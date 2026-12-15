import type { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { assertSameOrigin } from "@/lib/security/origin";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { writeAuditLog } from "@/lib/admin/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const productIdsSchema = z
  .array(z.string().trim().min(1))
  .min(1, "At least one product must be selected")
  .max(100, "Maximum 100 products per bulk operation");

const bulkActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("publish"),
    productIds: productIdsSchema,
  }),
  z.object({
    action: z.literal("unpublish"),
    productIds: productIdsSchema,
  }),
  z.object({
    action: z.literal("change_category"),
    productIds: productIdsSchema,
    categoryId: z.string().trim().min(1),
  }),
  z.object({
    action: z.literal("update_price_percent"),
    productIds: productIdsSchema,
    percentChange: z.coerce.number().min(-90).max(500),
  }),
  z.object({
    action: z.literal("delete"),
    productIds: productIdsSchema,
  }),
]);

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "catalog.manage");
    const body = await readJson(request);
    const parsed = bulkActionSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    const { action, productIds } = parsed.data;

    let affectedCount = 0;

    if (action === "publish") {
      const res = await prisma.product.updateMany({
        where: {
          id: { in: productIds },
          isDeleted: false,
          variants: { some: { isActive: true, isDeleted: false } },
        },
        data: { status: "PUBLISHED", publishedAt: new Date() },
      });
      affectedCount = res.count;
    } else if (action === "unpublish") {
      const res = await prisma.product.updateMany({
        where: { id: { in: productIds } },
        data: { status: "DRAFT" },
      });
      affectedCount = res.count;
    } else if (action === "change_category") {
      const res = await prisma.product.updateMany({
        where: { id: { in: productIds } },
        data: { categoryId: parsed.data.categoryId },
      });
      affectedCount = res.count;
    } else if (action === "update_price_percent") {
      const factor = 1 + parsed.data.percentChange / 100;
      const products = await prisma.product.findMany({
        where: { id: { in: productIds } },
        include: { variants: true },
      });

      for (const prod of products) {
        for (const variant of prod.variants) {
          const newPrice = Math.max(100, Math.round(variant.pricePaise * factor));
          const newMrp = Math.max(newPrice, Math.round(variant.mrpPaise * factor));
          await prisma.productVariant.update({
            where: { id: variant.id },
            data: { pricePaise: newPrice, mrpPaise: newMrp },
          });
        }

        // Recalculate min/max from active variants
        const updatedVariants = await prisma.productVariant.findMany({
          where: { productId: prod.id, isActive: true },
          select: { pricePaise: true, mrpPaise: true },
        });
        if (updatedVariants.length > 0) {
          const minPrice = Math.min(...updatedVariants.map((v) => v.pricePaise));
          const maxPrice = Math.max(...updatedVariants.map((v) => v.pricePaise));
          const maxMrp = Math.max(...updatedVariants.map((v) => v.mrpPaise));

          await prisma.product.update({
            where: { id: prod.id },
            data: { minPricePaise: minPrice, maxPricePaise: maxPrice, maxMrpPaise: maxMrp },
          });
        }
        affectedCount++;
      }
    } else if (action === "delete") {
      const res = await prisma.product.updateMany({
        where: { id: { in: productIds } },
        data: { isDeleted: true, deletedAt: new Date(), status: "ARCHIVED" },
      });
      affectedCount = res.count;
    }

    await writeAuditLog({
      actorId: actor.id,
      action: `product.bulk_${action}`,
      entityType: "Product",
      after: { action, count: affectedCount, productIds } as any,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    revalidatePath("/admin/products");
    revalidatePath("/products");
    revalidatePath("/");

    return apiSuccess({ affectedCount });
  } catch (error) {
    return handleApiError(error);
  }
}

