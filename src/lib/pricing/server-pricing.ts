import "server-only";

import { prisma } from "@/lib/db";
import {
  evaluateCartPricing,
  type CartItemInput,
  type CartPricingResult,
  type ComboRule,
  type CouponRule,
  type OfferRule,
} from "@/lib/pricing/calculator";
import { AppError } from "@/lib/utils/errors";

export type DbCartItemInput = {
  id: string;
  productId: string;
  variantId: string;
  categoryId: string;
  brandId: string | null;
  tags: string[];
  unitPricePaise: number;
  unitMrpPaise: number;
  quantity: number;
};

export async function evaluateServerCartPricing(input: {
  items: DbCartItemInput[];
  couponCode?: string | null;
  userId?: string | null;
  isAuthenticatedUser?: boolean;
  strictCoupon?: boolean;
  skipAutoOffers?: boolean;
  now?: Date;
}): Promise<{
  pricing: CartPricingResult;
  couponError: string | null;
}> {
  const {
    items,
    couponCode,
    userId,
    isAuthenticatedUser = Boolean(userId),
    strictCoupon = false,
    skipAutoOffers = false,
    now = new Date(),
  } = input;
  const normalizedCode = couponCode?.trim().toUpperCase() || null;

  // Merge duplicate (productId, variantId) lines before pricing calculation
  const mergedMap = new Map<string, DbCartItemInput>();
  for (const raw of items) {
    const key = `${raw.productId}:${raw.variantId}`;
    const existing = mergedMap.get(key);
    if (existing) {
      mergedMap.set(key, { ...existing, quantity: existing.quantity + raw.quantity });
    } else {
      mergedMap.set(key, { ...raw });
    }
  }
  const mergedItems = Array.from(mergedMap.values());

  const [rawOffers, rawCombos, rawCoupon] = await Promise.all([
    skipAutoOffers
      ? Promise.resolve([])
      : prisma.offer.findMany({
          where: {
            kind: "AUTOMATIC",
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
    skipAutoOffers
      ? Promise.resolve([])
      : prisma.comboOffer.findMany({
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
    normalizedCode
      ? prisma.coupon.findFirst({
          where: {
            code: normalizedCode,
            isActive: true,
            startsAt: { lte: now },
            OR: [{ endsAt: null }, { endsAt: { gte: now } }],
          },
        })
      : null,
  ]);

  let couponError: string | null = null;
  let validCoupon: CouponRule | null = null;

  if (normalizedCode) {
    if (!rawCoupon) {
      couponError = `Coupon "${normalizedCode}" is invalid or expired.`;
    } else if (rawCoupon.maxUses != null && rawCoupon.usedCount >= rawCoupon.maxUses) {
      couponError = `Coupon "${normalizedCode}" has reached its usage limit.`;
    } else if (rawCoupon.maxUsesPerUser != null && userId) {
      const userRedemptions = await prisma.order.count({
        where: {
          userId,
          couponCode: rawCoupon.code,
          status: { notIn: ["CANCELLED", "PAYMENT_FAILED", "EXPIRED", "PENDING_PAYMENT"] },
        },
      });
      if (userRedemptions >= rawCoupon.maxUsesPerUser) {
        couponError = isAuthenticatedUser
          ? `You have already used coupon "${normalizedCode}" the maximum allowed times.`
          : `Coupon "${normalizedCode}" cannot be applied to this order.`;
      }
    }

    if (!couponError && rawCoupon) {
      validCoupon = {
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
      };
    }

    if (couponError && strictCoupon) {
      throw new AppError(422, "INVALID_COUPON", couponError);
    }
  }

  const activeOffers: OfferRule[] = rawOffers.map((o) => ({
    id: o.id,
    title: o.title,
    type: o.type,
    valuePercent: o.valuePercent,
    valuePaise: o.valuePaise,
    maxDiscountPaise: o.maxDiscountPaise,
    minCartPaise: o.minCartPaise,
    minQuantity: o.minQuantity,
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

  const cartItems: CartItemInput[] = mergedItems.map((item) => ({
    id: item.id,
    productId: item.productId,
    variantId: item.variantId,
    categoryId: item.categoryId,
    brandId: item.brandId,
    tags: item.tags,
    unitPricePaise: item.unitPricePaise,
    unitMrpPaise: item.unitMrpPaise,
    quantity: item.quantity,
  }));

  const pricing = evaluateCartPricing({
    items: cartItems,
    activeOffers,
    activeCombos,
    coupon: validCoupon,
    freeShippingThresholdPaise: 99900,
    baseShippingPaise: 4900,
    now,
  });

  if (normalizedCode && validCoupon && !pricing.appliedCoupon && strictCoupon) {
    if (validCoupon.minCartPaise && pricing.subtotalPaise < validCoupon.minCartPaise) {
      throw new AppError(
        422,
        "COUPON_MIN_CART",
        `Minimum order of ₹${Math.round(validCoupon.minCartPaise / 100)} required for coupon "${normalizedCode}".`,
      );
    }
    throw new AppError(
      422,
      "COUPON_NOT_APPLICABLE",
      `Coupon "${normalizedCode}" cannot be combined with the active offers in your cart.`,
    );
  }

  return { pricing, couponError };
}
