import type { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { recalculateProductMetrics } from "@/lib/catalog/aggregates";
import { requireAdminActor } from "@/lib/admin/actor";
import { assertSameOrigin } from "@/lib/security/origin";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { writeAuditLog } from "@/lib/admin/audit";
import { AppError, NotFoundError } from "@/lib/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const updateInventorySchema = z.object({
  variantId: z.string().trim().min(1, "Variant ID is required"),
  quantity: z.number().int().min(-100000).max(100000),
  mode: z.enum(["INCREMENT", "SET"]).default("SET"),
  lowStockThreshold: z.number().int().min(0).max(1000).optional(),
  note: z.string().trim().max(500).optional(),
});

export async function GET(request: NextRequest) {
  try {
    await requireAdminActor(request, "inventory.manage");
    const { searchParams } = request.nextUrl;

    const rawPage = Number.parseInt(searchParams.get("page") || "1", 10);
    const rawPerPage = Number.parseInt(searchParams.get("perPage") || "25", 10);
    const page = Number.isFinite(rawPage) ? Math.max(1, rawPage) : 1;
    const perPage = Number.isFinite(rawPerPage) ? Math.min(100, Math.max(1, rawPerPage)) : 25;
    const q = searchParams.get("q")?.trim();
    const categoryId = searchParams.get("categoryId")?.trim();
    const status = searchParams.get("status"); // ALL, LOW_STOCK, OUT_OF_STOCK, HEALTHY

    const baseVariantFilter = {
      isDeleted: false,
      product: { isDeleted: false, ...(categoryId ? { categoryId } : {}) },
      ...(q
        ? {
            OR: [
              { sku: { contains: q, mode: "insensitive" as const } },
              { product: { name: { contains: q, mode: "insensitive" as const } } },
            ],
          }
        : {}),
    };

    const where: Record<string, unknown> = {
      variant: baseVariantFilter,
    };

    if (status === "OUT_OF_STOCK") {
      where.onHand = 0;
    } else if (status === "LOW_STOCK") {
      where.onHand = { gt: 0, lte: 10 };
    } else if (status === "HEALTHY") {
      where.onHand = { gt: 10 };
    }

    const activeWhere = {
      variant: { isDeleted: false, product: { isDeleted: false } },
    };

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
      prisma.inventory.aggregate({ where: activeWhere, _sum: { onHand: true } }),
      prisma.inventory.count({ where: { ...activeWhere, onHand: 0 } }),
      prisma.inventory.count({ where: { ...activeWhere, onHand: { gt: 0, lte: 10 } } }),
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

    if (mode === "SET" && quantity < 0) {
      throw new AppError(400, "INVALID_STOCK_QUANTITY", "Stock quantity cannot be negative.");
    }

    const txResult = await prisma.$transaction(async (tx) => {
      const variant = await tx.productVariant.findFirst({
        where: { id: variantId, isDeleted: false, product: { isDeleted: false } },
        include: { inventory: true },
      });

      if (!variant) throw new NotFoundError("Variant not found.");

      const lockedRows = await tx.$queryRaw<
        Array<{ onHand: number; reserved: number; lowStockThreshold: number }>
      >`
        SELECT "onHand", "reserved", "lowStockThreshold"
        FROM "Inventory"
        WHERE "variantId" = ${variantId}
        FOR UPDATE
      `;

      const currentOnHand = lockedRows[0]?.onHand ?? variant.inventory?.onHand ?? 0;
      const reserved = lockedRows[0]?.reserved ?? variant.inventory?.reserved ?? 0;
      const nextOnHand =
        mode === "SET" ? quantity : Math.max(0, currentOnHand + quantity);

      if (nextOnHand < reserved) {
        throw new AppError(
          409,
          "BELOW_RESERVED_STOCK",
          `Cannot reduce stock to ${nextOnHand} because ${reserved} unit(s) are currently reserved by active orders.`,
        );
      }

      const delta = nextOnHand - currentOnHand;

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

      // 2. Log movement if there was a quantity change (signed delta)
      if (delta !== 0) {
        await tx.stockMovement.create({
          data: {
            variantId,
            type: delta > 0 ? "PURCHASE" : "ADJUSTMENT",
            quantity: delta,
            note: note || `Manual ${mode === "SET" ? "set" : "adjustment"} by admin ${actor.id}`,
            actorId: actor.id,
          },
        });
      }

      // 3. Recalculate Product total stock and inStock status consistently
      await recalculateProductMetrics(variant.productId, tx);

      return { inv, currentOnHand, nextOnHand, delta };
    });

    await writeAuditLog({
      actorId: actor.id,
      action: "inventory.adjust" as any,
      entityType: "ProductVariant",
      entityId: variantId,
      before: { onHand: txResult.currentOnHand } as any,
      after: { onHand: txResult.nextOnHand, delta: txResult.delta, mode, note } as any,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    const updated = txResult.inv;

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
