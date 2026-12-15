import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { imageUrl } from "@/lib/catalog/media";
import { requirePosActor } from "@/lib/pos/auth";
import { handlePosOptions, withPosCors } from "@/lib/pos/cors";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { apiSuccess, handleApiError } from "@/lib/utils/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function OPTIONS(request: NextRequest) {
  return handlePosOptions(request);
}

export async function GET(request: NextRequest) {
  try {
    const actor = await requirePosActor(request, "pos.bill");
    await consumeRateLimit({
      key: `pos:lookup:${actor.id}`,
      limit: 300,
      windowSeconds: 60,
    });

    const { searchParams } = request.nextUrl;
    const q = searchParams.get("q")?.trim() || "";
    const sectionId = searchParams.get("sectionId")?.trim() || "";
    const rawLimit = Number.parseInt(searchParams.get("limit") || "20", 10);
    const limit = Number.isFinite(rawLimit) ? Math.min(40, Math.max(1, rawLimit)) : 20;

    if (!q && !sectionId) {
      return withPosCors(request, apiSuccess({ exactMatch: false, items: [] }));
    }

    const baseWhere = {
      isActive: true,
      isDeleted: false,
      product: {
        status: "PUBLISHED" as const,
        isDeleted: false,
      },
      ...(sectionId ? { sectionId } : {}),
    };

    const selectShape = {
      id: true,
      sku: true,
      barcode: true,
      size: true,
      colorName: true,
      pricePaise: true,
      mrpPaise: true,
      rackLocation: true,
      sectionId: true,
      section: { select: { id: true, name: true, code: true } },
      inventory: { select: { onHand: true, reserved: true } },
      product: {
        select: {
          id: true,
          name: true,
          slug: true,
          hsnCode: true,
          gstRate: true,
          brand: { select: { name: true } },
          images: {
            select: { publicId: true },
            orderBy: [{ isPrimary: "desc" as const }, { position: "asc" as const }],
            take: 1,
          },
        },
      },
    };

    // Check exact barcode or SKU match first for fast scanner workflow
    let exactMatch = false;
    let variants = q
      ? await prisma.productVariant.findMany({
          where: {
            ...baseWhere,
            OR: [
              { barcode: { equals: q, mode: "insensitive" } },
              { sku: { equals: q, mode: "insensitive" } },
            ],
          },
          select: selectShape,
          take: 5,
        })
      : [];

    if (variants.length === 1) {
      exactMatch = true;
    } else if (variants.length === 0) {
      variants = await prisma.productVariant.findMany({
        where: {
          ...baseWhere,
          ...(q
            ? {
                OR: [
                  { sku: { contains: q, mode: "insensitive" } },
                  { barcode: { contains: q, mode: "insensitive" } },
                  { product: { name: { contains: q, mode: "insensitive" } } },
                ],
              }
            : {}),
        },
        select: selectShape,
        orderBy: [{ product: { name: "asc" } }, { sizeOrder: "asc" }],
        take: limit,
      });
    }

    const items = variants.map((v) => {
      const available = v.inventory
        ? Math.max(0, v.inventory.onHand - v.inventory.reserved)
        : 0;
      return {
        variantId: v.id,
        productId: v.product.id,
        productName: v.product.name,
        slug: v.product.slug,
        brandName: v.product.brand?.name ?? null,
        sku: v.sku,
        barcode: v.barcode,
        size: v.size,
        colorName: v.colorName,
        pricePaise: v.pricePaise,
        mrpPaise: v.mrpPaise,
        gstRate: v.product.gstRate,
        hsnCode: v.product.hsnCode || "61091000",
        rackLocation: v.rackLocation,
        section: v.section,
        available,
        imageUrl: imageUrl(v.product.images[0]?.publicId, 160),
      };
    });

    return withPosCors(request, apiSuccess({ exactMatch, items }));
  } catch (error) {
    return withPosCors(request, handleApiError(error));
  }
}
