import type { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { assertSameOrigin } from "@/lib/security/origin";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { writeAuditLog } from "@/lib/admin/audit";
import { NotFoundError } from "@/lib/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const updateInventorySchema = z.object({
  variantId: z.string().trim().min(1, "Variant ID is required"),
  quantity: z.number().int(),
  mode: z.enum(["INCREMENT", "SET"]).default("SET"),
  lowStockThreshold: z.number().int().min(0).max(1000).optional(),
  note: z.string().trim().max(500).optional(),
});

export async function GET(request: NextRequest) {
  try {
    await requireAdminActor(request, "inventory.manage");
    const { searchParams } = request.nextUrl;

    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const perPage = Math.min(100, Math.max(1, parseInt(searchParams.get("perPage") || "25", 10)));
    const q = searchParams.get("q")?.trim();
    const categoryId = searchParams.get("categoryId")?.trim();
    const status = searchParams.get("status"); // ALL, LOW_STOCK, OUT_OF_STOCK, HEALTHY

    const where: any = {};

    if (q) {
      where.variant = {
        OR: [
          { sku: { contains: q, mode: "insensitive" } },
          { product: { name: { contains: q, mode: "insensitive" } } },
        ],
      };
    }

    if (categoryId) {
      where.variant = {
        ...(where.variant || {}),
        product: {
          ...(where.variant?.product || {}),
          categoryId,
        },
      };
    }

    if (status === "OUT_OF_STOCK") {
      where.onHand = 0;
    } else if (status === "LOW_STOCK") {
      where.onHand = { gt: 0, lte: 10 };
    } else if (status === "HEALTHY") {
      where.onHand = { gt: 10 };
    }

    // Parallel fetch for stats, categories, and paginated records
    const [
      totalCount,
      totalUnitsResult,
      outOfStockCount,
      lowStockCount,
      records,
      categories,
    ] = await Promise.all([
      prisma.inventory.count({ where }),
      prisma.inventory.aggregate({ _sum: { onHand: true } }),
      prisma.inventory.count({ where: { onHand: 0 } }),
      prisma.inventory.count({ where: { onHand: { gt: 0, lte: 10 } } }),
      prisma.inventory.findMany({
        where,
        include: {
          variant: {
            select: {
              id: true,
              sku: true,
              size: true,
              colorName: true,
              colorHex: true,
              pricePaise: true,
              mrpPaise: true,
              productId: true,
              product: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  status: true,
                  category: {
                    select: { id: true, name: true },
                  },
                  images: {
                    where: { isPrimary: true },
                    take: 1,
                    select: { publicId: true },
                  },
                },
              },
            },
          },
        },
        orderBy: [{ onHand: "asc" }, { updatedAt: "desc" }],
        skip: (page - 1) * perPage,
        take: perPage,
      }),
      prisma.category.findMany({
        where: { isActive: true },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      }),
    ]);

    const totalSkus = await prisma.inventory.count();

    const items = records.map((inv) => ({
      id: inv.id,
      variantId: inv.variantId,
      productId: inv.variant.productId,
      productName: inv.variant.product.name,
      productSlug: inv.variant.product.slug,
      productStatus: inv.variant.product.status,
      categoryName: inv.variant.product.category?.name || "Uncategorized",
      imagePublicId: inv.variant.product.images[0]?.publicId || null,
      sku: inv.variant.sku,
      size: inv.variant.size,
      colorName: inv.variant.colorName,
      colorHex: inv.variant.colorHex,
      pricePaise: inv.variant.pricePaise,
      mrpPaise: inv.variant.mrpPaise,
      onHand: inv.onHand,
      reserved: inv.reserved,
      lowStockThreshold: inv.lowStockThreshold,
      updatedAt: inv.updatedAt.toISOString(),
    }));

    return apiSuccess({
      items,
      categories,
      stats: {
        totalSkus,
        totalUnits: totalUnitsResult._sum.onHand || 0,
        lowStockCount,
        outOfStockCount,
      },
      pagination: {
        page,
        perPage,
        total: totalCount,
        totalPages: Math.ceil(totalCount / perPage),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "inventory.manage");
    const body = await readJson(request);
    const parsed = updateInventorySchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    const { variantId, quantity, mode, lowStockThreshold, note } = parsed.data;

    const variant = await prisma.productVariant.findUnique({
      where: { id: variantId },
      include: { inventory: true },
    });

    if (!variant) throw new NotFoundError("Variant not found.");

    const currentOnHand = variant.inventory?.onHand ?? 0;
    const nextOnHand = mode === "SET" ? Math.max(0, quantity) : Math.max(0, currentOnHand + quantity);
    const delta = nextOnHand - currentOnHand;

    const updated = await prisma.$transaction(async (tx) => {
      // 1. Update or create inventory
      const inv = await tx.inventory.upsert({
        where: { variantId },
        update: {
          onHand: nextOnHand,
          ...(lowStockThreshold !== undefined ? { lowStockThreshold } : {}),
        },
        create: {
          variantId,
          onHand: nextOnHand,
          lowStockThreshold: lowStockThreshold ?? 5,
        },
      });

      // 2. Log movement if there was a quantity change
      if (delta !== 0) {
        await tx.stockMovement.create({
          data: {
            variantId,
            type: delta > 0 ? "PURCHASE" : "ADJUSTMENT",
            quantity: Math.abs(delta),
            note: note || `Manual ${mode === "SET" ? "set" : "adjustment"} by admin ${actor.id}`,
            actorId: actor.id,
          },
        });
      }

      // 3. Recalculate Product total stock and inStock status
      const allVariants = await tx.inventory.findMany({
        where: { variant: { productId: variant.productId } },
        select: { onHand: true },
      });
      const totalStock = allVariants.reduce((sum, v) => sum + v.onHand, 0);

      await tx.product.update({
        where: { id: variant.productId },
        data: {
          totalStock,
          inStock: totalStock > 0,
        },
      });

      return inv;
    });

    await writeAuditLog({
      actorId: actor.id,
      action: "inventory.adjust" as any,
      entityType: "ProductVariant",
      entityId: variantId,
      before: { onHand: currentOnHand } as any,
      after: { onHand: nextOnHand, delta, mode, note } as any,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    return apiSuccess({
      variantId,
      onHand: updated.onHand,
      lowStockThreshold: updated.lowStockThreshold,
      updatedAt: updated.updatedAt.toISOString(),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
