/**
 * Single Source of Truth for all pricing calculations across GM Garments.
 * Pure functions: zero DB queries, zero side effects. Used identically across
 * product cards, PDP, cart, offer landing pages, and checkout validation.
 */

import { discountPercent } from "./money";

export type DiscountType = "PERCENT" | "FLAT" | "BUY_X_GET_Y" | "FREE_SHIPPING";

export type OfferRule = {
  id: string;
  title: string;
  slug?: string;
  type: DiscountType;
  valuePercent?: number | null;
  valuePaise?: number | null;
  maxDiscountPaise?: number | null;
  minCartPaise?: number | null;
  minQuantity?: number | null;
  buyQuantity?: number | null;
  getQuantity?: number | null;
  getPercentOff?: number | null;
  priority: number;
  stackableWithCoupons?: boolean;
  appliesToAll?: boolean;
  categoryIds?: string[];
  brandIds?: string[];
  tagSlugs?: string[];
  productIds?: string[];
  startsAt: Date | string;
  endsAt?: Date | string | null;
  isActive: boolean;
};

export type ComboRuleItem = {
  productId: string;
  variantId?: string | null;
  quantity: number;
};

export type ComboRule = {
  id: string;
  title: string;
  slug?: string;
  comboPricePaise?: number | null;
  discountPercent?: number | null;
  items: ComboRuleItem[];
  startsAt: Date | string;
  endsAt?: Date | string | null;
  isActive: boolean;
  priority?: number;
};

export type CouponRule = {
  id?: string;
  code: string;
  discountType: "PERCENT" | "FLAT";
  valuePercent?: number | null;
  valuePaise?: number | null;
  maxDiscountPaise?: number | null;
  minCartPaise?: number | null;
  startsAt?: Date | string;
  endsAt?: Date | string | null;
  isActive?: boolean;
};

export type ProductTargetInput = {
  id: string;
  categoryId: string;
  brandId?: string | null;
  tags?: string[];
};

export type VariantTargetInput = {
  id?: string;
  pricePaise: number;
  mrpPaise: number;
  quantity?: number;
};

export type ProductPriceResult = {
  basePricePaise: number;
  mrpPaise: number;
  finalPricePaise: number;
  discountPaise: number;
  discountPercent: number;
  appliedOffer: {
    id: string;
    title: string;
    type: DiscountType;
    discountPaise: number;
  } | null;
};

export type CartItemInput = {
  id: string;
  productId: string;
  variantId: string;
  categoryId: string;
  brandId?: string | null;
  tags?: string[];
  unitPricePaise: number;
  unitMrpPaise: number;
  quantity: number;
};

export type CartLineResult = {
  item: CartItemInput;
  lineBasePaise: number;
  lineMrpPaise: number;
  lineFinalPaise: number;
  lineDiscountPaise: number;
  appliedOffer: {
    id: string;
    title: string;
    type: DiscountType;
    discountPaise: number;
  } | null;
};

export type AppliedComboResult = {
  comboId: string;
  title: string;
  count: number;
  savingsPaise: number;
  finalComboPricePaise: number;
};

export type CartPricingResult = {
  lines: CartLineResult[];
  subtotalPaise: number;
  mrpTotalPaise: number;
  productSavingsPaise: number;
  comboSavingsPaise: number;
  combos: AppliedComboResult[];
  couponDiscountPaise: number;
  appliedCoupon: {
    code: string;
    discountPaise: number;
  } | null;
  shippingPaise: number;
  isShippingFree: boolean;
  totalPaise: number;
  totalSavingsPaise: number;
};

/**
 * Checks whether an offer/combo/coupon is active at the given timestamp.
 */
export function isScheduleLive(
  rule: { isActive?: boolean; startsAt?: Date | string; endsAt?: Date | string | null },
  now: Date = new Date(),
): boolean {
  if (rule.isActive === false) return false;
  const current = now.getTime();
  if (rule.startsAt) {
    const start = new Date(rule.startsAt).getTime();
    if (current < start) return false;
  }
  if (rule.endsAt) {
    const end = new Date(rule.endsAt).getTime();
    if (current > end) return false;
  }
  return true;
}

/**
 * Checks if a specific product matches the targeting conditions of an offer.
 */
export function matchesOfferTarget(
  offer: OfferRule,
  product: ProductTargetInput,
  now: Date = new Date(),
): boolean {
  if (!isScheduleLive(offer, now)) return false;
  if (offer.appliesToAll) return true;

  if (offer.productIds?.length && offer.productIds.includes(product.id)) {
    return true;
  }

  if (offer.categoryIds?.length && offer.categoryIds.includes(product.categoryId)) {
    return true;
  }

  if (product.brandId && offer.brandIds?.length && offer.brandIds.includes(product.brandId)) {
    return true;
  }

  if (product.tags?.length && offer.tagSlugs?.length) {
    const tagSet = new Set(product.tags.map((t) => t.toLowerCase()));
    if (offer.tagSlugs.some((t) => tagSet.has(t.toLowerCase()))) {
      return true;
    }
  }

  return false;
}

/**
 * Calculates discount for a single unit under an offer rule.
 */
function calculateUnitDiscount(offer: OfferRule, pricePaise: number): number {
  if (offer.type === "PERCENT" && offer.valuePercent) {
    let discount = Math.round((pricePaise * offer.valuePercent) / 100);
    if (offer.maxDiscountPaise && discount > offer.maxDiscountPaise) {
      discount = offer.maxDiscountPaise;
    }
    return Math.min(pricePaise, Math.max(0, discount));
  }

  if (offer.type === "FLAT" && offer.valuePaise) {
    return Math.min(pricePaise, Math.max(0, offer.valuePaise));
  }

  return 0;
}

/**
 * Evaluates the final price and best matching offer for a product variant.
 * 
 * Conflict Resolution Rule:
 * 1. Filter all active offers that target this product.
 * 2. Calculate the discount paise for each matching offer.
 * 3. Choose the offer granting the MAXIMUM savings to the customer (best price).
 * 4. In case of a tie in savings, choose the offer with HIGHER priority.
 */
export function evaluateProductPrice(input: {
  product: ProductTargetInput;
  variant: VariantTargetInput;
  activeOffers: OfferRule[];
  now?: Date;
}): ProductPriceResult {
  const { product, variant, activeOffers, now = new Date() } = input;
  const basePrice = variant.pricePaise;
  const mrp = variant.mrpPaise;

  const matchingOffers = activeOffers.filter(
    (offer) => isScheduleLive(offer, now) && matchesOfferTarget(offer, product, now),
  );

  let bestOffer: {
    id: string;
    title: string;
    type: DiscountType;
    discountPaise: number;
    priority: number;
  } | null = null;

  for (const offer of matchingOffers) {
    const discount = calculateUnitDiscount(offer, basePrice);
    if (discount <= 0) continue;

    if (
      !bestOffer ||
      discount > bestOffer.discountPaise ||
      (discount === bestOffer.discountPaise && offer.priority > bestOffer.priority)
    ) {
      bestOffer = {
        id: offer.id,
        title: offer.title,
        type: offer.type,
        discountPaise: discount,
        priority: offer.priority,
      };
    }
  }

  const finalPrice = bestOffer ? Math.max(0, basePrice - bestOffer.discountPaise) : basePrice;
  const totalDiscount = Math.max(0, mrp - finalPrice);
  const percent = discountPercent(mrp, finalPrice);

  return {
    basePricePaise: basePrice,
    mrpPaise: mrp,
    finalPricePaise: finalPrice,
    discountPaise: totalDiscount,
    discountPercent: percent,
    appliedOffer: bestOffer
      ? {
          id: bestOffer.id,
          title: bestOffer.title,
          type: bestOffer.type,
          discountPaise: bestOffer.discountPaise,
        }
      : null,
  };
}

/**
 * Evaluates full cart pricing, including:
 * 1. Line items with best individual product offers
 * 2. Automatic Combo Offer bundle detection & bundle discount
 * 3. Cart-level subtotal calculations
 * 4. Coupon validation, min-spend validation, and capping
 * 5. Free shipping threshold calculation
 */
export function evaluateCartPricing(input: {
  items: CartItemInput[];
  activeOffers: OfferRule[];
  activeCombos?: ComboRule[];
  coupon?: CouponRule | null;
  freeShippingThresholdPaise?: number;
  baseShippingPaise?: number;
  now?: Date;
}): CartPricingResult {
  const {
    items,
    activeOffers,
    activeCombos = [],
    coupon = null,
    freeShippingThresholdPaise = 99900, // ₹999 free shipping standard
    baseShippingPaise = 4900,          // ₹49 standard shipping
    now = new Date(),
  } = input;

  // 1. Merge duplicate (productId, variantId) items so BOGO + combo math cannot be split across lines
  const mergedMap = new Map<string, CartItemInput>();
  for (const raw of items) {
    const key = `${raw.productId}:${raw.variantId}`;
    const existing = mergedMap.get(key);
    if (existing) {
      mergedMap.set(key, { ...existing, quantity: existing.quantity + raw.quantity });
    } else {
      mergedMap.set(key, { ...raw });
    }
  }
  const normalizedItems = Array.from(mergedMap.values());
  const rawCartBasePaise = normalizedItems.reduce(
    (acc, item) => acc + item.unitPricePaise * item.quantity,
    0,
  );

  // 2. Evaluate Line Items with individual product offers
  const lines: CartLineResult[] = normalizedItems.map((item) => {
    const productTarget: ProductTargetInput = {
      id: item.productId,
      categoryId: item.categoryId,
      brandId: item.brandId,
      tags: item.tags,
    };

    const evaluated = evaluateProductPrice({
      product: productTarget,
      variant: {
        pricePaise: item.unitPricePaise,
        mrpPaise: item.unitMrpPaise,
      },
      activeOffers: activeOffers.filter(
        (o) =>
          (!o.minQuantity || item.quantity >= o.minQuantity) &&
          (!o.minCartPaise || rawCartBasePaise >= o.minCartPaise),
      ),
      now,
    });

    const lineBase = item.unitPricePaise * item.quantity;
    const lineMrp = item.unitMrpPaise * item.quantity;
    let lineFinal = evaluated.finalPricePaise * item.quantity;
    let lineDiscount = lineBase - lineFinal;
    let appliedOffer = evaluated.appliedOffer;

    // Also evaluate BUY_X_GET_Y offers at line-quantity level
    for (const offer of activeOffers) {
      if (
        offer.type !== "BUY_X_GET_Y" ||
        !offer.buyQuantity ||
        !offer.getQuantity ||
        !matchesOfferTarget(offer, productTarget, now) ||
        (offer.minQuantity && item.quantity < offer.minQuantity) ||
        (offer.minCartPaise && rawCartBasePaise < offer.minCartPaise)
      ) {
        continue;
      }
      const groupSize = offer.buyQuantity + offer.getQuantity;
      if (groupSize <= 0 || item.quantity < groupSize) continue;
      const freeUnits = Math.floor(item.quantity / groupSize) * offer.getQuantity;
      const pct = offer.getPercentOff ?? 100;
      const bogoDiscount = Math.min(
        lineBase,
        Math.round(freeUnits * item.unitPricePaise * (pct / 100)),
      );
      if (bogoDiscount > lineDiscount) {
        lineDiscount = bogoDiscount;
        lineFinal = Math.max(0, lineBase - bogoDiscount);
        appliedOffer = {
          id: offer.id,
          title: offer.title,
          type: offer.type,
          discountPaise: Math.round(bogoDiscount / item.quantity),
        };
      }
    }

    return {
      item,
      lineBasePaise: lineBase,
      lineMrpPaise: lineMrp,
      lineFinalPaise: lineFinal,
      lineDiscountPaise: lineDiscount,
      appliedOffer,
    };
  });

  const baseSubtotal = lines.reduce((acc, l) => acc + l.lineFinalPaise, 0);
  const mrpTotal = lines.reduce((acc, l) => acc + l.lineMrpPaise, 0);
  const productSavings = lines.reduce((acc, l) => acc + l.lineDiscountPaise, 0);

  // 3. Evaluate Combo Offer Bundles using exact per-line remaining unit pools
  const appliedCombos: AppliedComboResult[] = [];
  let totalComboSavings = 0;
  const remainingUnits = lines.map((l) => l.item.quantity);

  const liveCombos = activeCombos.filter((c) => isScheduleLive(c, now));
  for (const combo of liveCombos) {
    if (!combo.items.length) continue;

    let possibleBundles = 0;
    let totalConsumedValuePaise = 0;
    const simulatedRemaining = [...remainingUnits];

    // Greedily consume complete bundles one at a time against shared pool
    while (true) {
      let canFormBundle = true;
      let singleBundleValuePaise = 0;
      const stepRemaining = [...simulatedRemaining];

      for (const req of combo.items) {
        let needed = req.quantity;
        for (let idx = 0; idx < lines.length && needed > 0; idx++) {
          const line = lines[idx]!;
          const matchesProduct = line.item.productId === req.productId;
          const matchesVariant = !req.variantId || line.item.variantId === req.variantId;
          if (!matchesProduct || !matchesVariant) continue;

          const avail = stepRemaining[idx] ?? 0;
          if (avail <= 0) continue;

          const take = Math.min(avail, needed);
          const effectiveUnitPrice = line.lineFinalPaise / line.item.quantity;
          singleBundleValuePaise += effectiveUnitPrice * take;
          stepRemaining[idx] = avail - take;
          needed -= take;
        }
        if (needed > 0) {
          canFormBundle = false;
          break;
        }
      }

      if (!canFormBundle) break;

      possibleBundles += 1;
      totalConsumedValuePaise += singleBundleValuePaise;
      for (let i = 0; i < stepRemaining.length; i++) {
        simulatedRemaining[i] = stepRemaining[i]!;
      }
    }

    if (possibleBundles > 0) {
      const roundedBase = Math.round(totalConsumedValuePaise);
      let targetBundlePrice = roundedBase;
      if (combo.comboPricePaise != null) {
        targetBundlePrice = combo.comboPricePaise * possibleBundles;
      } else if (combo.discountPercent != null) {
        targetBundlePrice = Math.round((roundedBase * (100 - combo.discountPercent)) / 100);
      }

      const totalSavingsForCombo = Math.max(0, roundedBase - targetBundlePrice);
      if (totalSavingsForCombo > 0) {
        appliedCombos.push({
          comboId: combo.id,
          title: combo.title,
          count: possibleBundles,
          savingsPaise: totalSavingsForCombo,
          finalComboPricePaise: targetBundlePrice,
        });
        totalComboSavings += totalSavingsForCombo;
        for (let i = 0; i < simulatedRemaining.length; i++) {
          remainingUnits[i] = simulatedRemaining[i]!;
        }
      }
    }
  }

  const subtotalAfterCombos = Math.max(0, baseSubtotal - totalComboSavings);

  // 4. Evaluate Coupon Application on post-combo prices
  let couponDiscount = 0;
  let appliedCouponResult: { code: string; discountPaise: number } | null = null;

  if (coupon && isScheduleLive(coupon, now)) {
    const offerById = new Map(activeOffers.map((o) => [o.id, o]));
    const couponEligiblePreCombo = lines.reduce((acc, line) => {
      if (line.appliedOffer) {
        const rule = offerById.get(line.appliedOffer.id);
        if (rule && rule.stackableWithCoupons === false) {
          return acc;
        }
      }
      return acc + line.lineFinalPaise;
    }, 0);
    const postComboRatio = baseSubtotal > 0 ? subtotalAfterCombos / baseSubtotal : 1;
    const effectiveCouponBase = Math.min(
      subtotalAfterCombos,
      Math.round(couponEligiblePreCombo * postComboRatio),
    );
    const meetsMinCart = !coupon.minCartPaise || effectiveCouponBase >= coupon.minCartPaise;
    if (meetsMinCart && effectiveCouponBase > 0) {
      if (coupon.discountType === "PERCENT" && coupon.valuePercent) {
        couponDiscount = Math.round((effectiveCouponBase * coupon.valuePercent) / 100);
      } else if (coupon.discountType === "FLAT" && coupon.valuePaise) {
        couponDiscount = coupon.valuePaise;
      }

      if (coupon.maxDiscountPaise && couponDiscount > coupon.maxDiscountPaise) {
        couponDiscount = coupon.maxDiscountPaise;
      }

      couponDiscount = Math.min(effectiveCouponBase, Math.max(0, couponDiscount));
      if (couponDiscount > 0) {
        appliedCouponResult = {
          code: coupon.code,
          discountPaise: couponDiscount,
        };
      }
    }
  }

  // 5. Evaluate Shipping against net post-coupon subtotal
  const netSubtotal = Math.max(0, subtotalAfterCombos - couponDiscount);
  const hasFreeShippingOffer = activeOffers.some(
    (o) =>
      isScheduleLive(o, now) &&
      o.type === "FREE_SHIPPING" &&
      (!o.minCartPaise || netSubtotal >= o.minCartPaise),
  );

  const isShippingFree =
    normalizedItems.length === 0 ||
    netSubtotal >= freeShippingThresholdPaise ||
    hasFreeShippingOffer;

  const shipping = isShippingFree ? 0 : baseShippingPaise;

  const totalPaise = netSubtotal + shipping;
  const totalSavings = mrpTotal - netSubtotal;

  return {
    lines,
    subtotalPaise: subtotalAfterCombos,
    mrpTotalPaise: mrpTotal,
    productSavingsPaise: productSavings,
    comboSavingsPaise: totalComboSavings,
    combos: appliedCombos,
    couponDiscountPaise: couponDiscount,
    appliedCoupon: appliedCouponResult,
    shippingPaise: shipping,
    isShippingFree,
    totalPaise,
    totalSavingsPaise: Math.max(0, totalSavings),
  };
}

