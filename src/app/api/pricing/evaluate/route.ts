import type { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { evaluateCartPricing, type OfferRule, type ComboRule, type CouponRule } from "@/lib/pricing/calculator";
import { assertSameOrigin } from "@/lib/security/origin";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const evaluateRequestSchema = z.object({
  items: z.array(
    z.object({
      id: z.string().trim().min(1),
      productId: z.string().trim().min(1),
      variantId: z.string().trim().min(1),
      categoryId: z.string().trim().min(1),
      brandId: z.string().trim().nullish(),
      tags: z.array(z.string().trim()).default([]),
      unitPricePaise: z.coerce.number().int().min(0),
      unitMrpPaise: z.coerce.number().int().min(0),
      quantity: z.coerce.number().int().min(1),
    }),
  ),
  couponCode: z.string().trim().nullish(),
});

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const body = await readJson(request);
    const parsed = evaluateRequestSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    const now = new Date();

    // 1. Fetch all currently active offers
    const [rawOffers, rawCombos, rawCoupon] = await Promise.all([
      prisma.offer.findMany({
        where: {
          isActive: true,
          startsAt: { lte: now },
          OR: [{ endsAt: null }, { endsAt: { gte: now } }],
        },
        include: {
          categories: { select: { categoryId: true } },
          brands: { select: { brandId: true } },
          tags: { select: { tag: { select: { slug: true } } } },
          products: { select: { productId: true } },
        },
        orderBy: { priority: "desc" },
      }),
      prisma.comboOffer.findMany({
        where: {
          isActive: true,
          startsAt: { lte: now },
          OR: [{ endsAt: null }, { endsAt: { gte: now } }],
        },
        include: {
          items: true,
        },
        orderBy: { priority: "desc" },
      }),
      parsed.data.couponCode
        ? prisma.coupon.findFirst({
            where: {
              code: parsed.data.couponCode.toUpperCase(),
              isActive: true,
              startsAt: { lte: now },
              OR: [{ endsAt: null }, { endsAt: { gte: now } }],
            },
          })
        : null,
    ]);

    // Format active offers into pure OfferRules
    const activeOffers: OfferRule[] = rawOffers.map((o) => ({
      id: o.id,
      title: o.title,
      type: o.type,
      valuePercent: o.valuePercent,
      valuePaise: o.valuePaise,
      maxDiscountPaise: o.maxDiscountPaise,
      minCartPaise: o.minCartPaise,
      buyQuantity: o.buyQuantity,
      getQuantity: o.getQuantity,
      getPercentOff: o.getPercentOff,
      priority: o.priority,
      stackableWithCoupons: o.stackable,
      appliesToAll: o.appliesToAll,
      categoryIds: o.categories.map((c) => c.categoryId),
      brandIds: o.brands.map((b) => b.brandId),
      tagSlugs: o.tags.map((t) => t.tag.slug),
      productIds: o.products.map((p) => p.productId),
      startsAt: o.startsAt,
      endsAt: o.endsAt,
      isActive: o.isActive,
    }));

    // Format active combos
    const activeCombos: ComboRule[] = rawCombos.map((c) => ({
      id: c.id,
      title: c.title,
      comboPricePaise: c.comboPricePaise,
      discountPercent: c.discountPercent,
      startsAt: c.startsAt,
      endsAt: c.endsAt,
      isActive: c.isActive,
      items: c.items.map((i) => ({
        productId: i.productId,
        variantId: i.variantId,
        quantity: i.quantity,
      })),
    }));

    // Format coupon if found and verify maximum usage limits
    const isCouponExhausted =
      rawCoupon && rawCoupon.maxUses != null && rawCoupon.usedCount >= rawCoupon.maxUses;

    const coupon: CouponRule | null =
      rawCoupon && !isCouponExhausted
        ? {
            id: rawCoupon.id,
            code: rawCoupon.code,
            discountType: rawCoupon.discountType === "FLAT" ? "FLAT" : "PERCENT",
            valuePercent: rawCoupon.valuePercent,
            valuePaise: rawCoupon.valuePaise,
            maxDiscountPaise: rawCoupon.maxDiscountPaise,
            minCartPaise: rawCoupon.minCartPaise,
            startsAt: rawCoupon.startsAt,
            endsAt: rawCoupon.endsAt,
            isActive: rawCoupon.isActive,
          }
        : null;

    // Run pure pricing calculation
    const pricing = evaluateCartPricing({
      items: parsed.data.items,
      activeOffers,
      activeCombos,
      coupon,
      now,
    });

    return apiSuccess({ pricing });
  } catch (error) {
    return handleApiError(error);
  }
}
