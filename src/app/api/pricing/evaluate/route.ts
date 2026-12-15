import type { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCustomerSession } from "@/lib/auth/session";
import { evaluateServerCartPricing, type DbCartItemInput } from "@/lib/pricing/server-pricing";
import { assertSameOrigin } from "@/lib/security/origin";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { requestMeta } from "@/lib/security/request-meta";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { AppError } from "@/lib/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const evaluateRequestSchema = z.object({
  items: z.array(
    z.object({
      id: z.string().trim().min(1),
      productId: z.string().trim().min(1),
      variantId: z.string().trim().min(1).optional(),
      quantity: z.coerce.number().int().min(1).max(99),
    }),
  ).max(50, "Maximum 50 line items per pricing request"),
  couponCode: z.string().trim().nullish(),
});

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const meta = requestMeta(request);
    await consumeRateLimit({
      key: `pricing:eval:${meta.rateLimitKey}`,
      limit: 60,
      windowSeconds: 60,
    });
    const body = await readJson(request);
    const parsed = evaluateRequestSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    if (parsed.data.items.length === 0) {
      const { pricing, couponError } = await evaluateServerCartPricing({
        items: [],
        couponCode: parsed.data.couponCode,
      });
      return apiSuccess({ pricing, couponError });
    }

    const variantIds = parsed.data.items.map((i) => i.variantId || i.id);
    const dbVariants = await prisma.productVariant.findMany({
      where: {
        id: { in: variantIds },
        isActive: true,
        isDeleted: false,
        product: { status: "PUBLISHED", isDeleted: false },
      },
      include: {
        product: {
          select: {
            id: true,
            categoryId: true,
            brandId: true,
            tags: { select: { tag: { select: { slug: true } } } },
          },
        },
      },
    });

    const variantMap = new Map(dbVariants.map((v) => [v.id, v]));
    const dbItems: DbCartItemInput[] = [];

    for (const item of parsed.data.items) {
      const variantId = item.variantId || item.id;
      const dbVariant = variantMap.get(variantId);
      if (!dbVariant || dbVariant.productId !== item.productId) {
        throw new AppError(422, "PRODUCT_UNAVAILABLE", "One or more cart items are no longer available.");
      }

      dbItems.push({
        id: item.id,
        productId: dbVariant.productId,
        variantId: dbVariant.id,
        categoryId: dbVariant.product.categoryId,
        brandId: dbVariant.product.brandId,
        tags: dbVariant.product.tags.map((t) => t.tag.slug),
        unitPricePaise: dbVariant.pricePaise,
        unitMrpPaise: dbVariant.mrpPaise,
        quantity: item.quantity,
      });
    }

    const session = await getCustomerSession();
    const { pricing, couponError } = await evaluateServerCartPricing({
      items: dbItems,
      couponCode: parsed.data.couponCode,
      userId: session?.user?.id ?? null,
    });

    return apiSuccess({ pricing, couponError });
  } catch (error) {
    return handleApiError(error);
  }
}
