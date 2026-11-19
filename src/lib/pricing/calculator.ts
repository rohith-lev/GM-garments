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
export function matchesOfferTarget(offer: OfferRule, product: ProductTargetInput): boolean {
  if (!isScheduleLive(offer)) return false;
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
    (offer) => isScheduleLive(offer, now) && matchesOfferTarget(offer, product),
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
    baseShippingPaise = 7000,          // ₹70 standard shipping
    now = new Date(),
  } = input;

  // 1. Evaluate Line Items with individual product offers
  const lines: CartLineResult[] = items.map((item) => {
    const evaluated = evaluateProductPrice({
      product: {
        id: item.productId,
        categoryId: item.categoryId,
        brandId: item.brandId,
        tags: item.tags,
      },
      variant: {
        pricePaise: item.unitPricePaise,
        mrpPaise: item.unitMrpPaise,
      },
      activeOffers,
      now,
    });

    const lineBase = item.unitPricePaise * item.quantity;
    const lineMrp = item.unitMrpPaise * item.quantity;
    const lineFinal = evaluated.finalPricePaise * item.quantity;
    const lineDiscount = lineBase - lineFinal;

    return {
      item,
      lineBasePaise: lineBase,
      lineMrpPaise: lineMrp,
      lineFinalPaise: lineFinal,
      lineDiscountPaise: lineDiscount,
      appliedOffer: evaluated.appliedOffer,
    };
  });

  const baseSubtotal = lines.reduce((acc, l) => acc + l.lineFinalPaise, 0);
  const mrpTotal = lines.reduce((acc, l) => acc + l.lineMrpPaise, 0);
  const productSavings = lines.reduce((acc, l) => acc + l.lineDiscountPaise, 0);

  // 2. Evaluate Combo Offer Bundles
  // A combo applies when all bundle items exist in the cart with required quantities.
  const appliedCombos: AppliedComboResult[] = [];
  let totalComboSavings = 0;

  // Inventory pool tracking to ensure multiple combos consume items properly
  const itemCounts = new Map<string, number>();
  for (const item of items) {
    const key = `${item.productId}:${item.variantId}`;
    itemCounts.set(key, (itemCounts.get(key) || 0) + item.quantity);
    // Also track by product ID if combo doesn't specify a variant
    itemCounts.set(item.productId, (itemCounts.get(item.productId) || 0) + item.quantity);
  }

  const liveCombos = activeCombos.filter((c) => isScheduleLive(c, now));
  for (const combo of liveCombos) {
    if (!combo.items.length) continue;

    // Determine how many complete bundles exist in the cart
    let possibleBundles = Infinity;
    for (const req of combo.items) {
      const available = req.variantId
        ? itemCounts.get(`${req.productId}:${req.variantId}`) || 0
        : itemCounts.get(req.productId) || 0;
      const bundlesFromThis = Math.floor(available / req.quantity);
      if (bundlesFromThis < possibleBundles) {
        possibleBundles = bundlesFromThis;
      }
    }

    if (possibleBundles > 0 && possibleBundles !== Infinity) {
      // Calculate bundle savings
      let bundleBasePrice = 0;
      for (const req of combo.items) {
        const cartItem = items.find(
          (i) => i.productId === req.productId && (!req.variantId || i.variantId === req.variantId),
        );
        const unitPrice = cartItem ? cartItem.unitPricePaise : 0;
        bundleBasePrice += unitPrice * req.quantity;
      }

      let bundleFinalPrice = bundleBasePrice;
      if (combo.comboPricePaise != null) {
        bundleFinalPrice = combo.comboPricePaise;
      } else if (combo.discountPercent != null) {
        bundleFinalPrice = Math.round(
          (bundleBasePrice * (100 - combo.discountPercent)) / 100,
        );
      }

      const savingsPerBundle = Math.max(0, bundleBasePrice - bundleFinalPrice);
      const totalSavingsForCombo = savingsPerBundle * possibleBundles;

      if (totalSavingsForCombo > 0) {
        appliedCombos.push({
          comboId: combo.id,
          title: combo.title,
          count: possibleBundles,
          savingsPaise: totalSavingsForCombo,
          finalComboPricePaise: bundleFinalPrice * possibleBundles,
        });

        totalComboSavings += totalSavingsForCombo;

        // Deduct consumed items from pool
        for (const req of combo.items) {
          const used = req.quantity * possibleBundles;
          if (req.variantId) {
            const key = `${req.productId}:${req.variantId}`;
            itemCounts.set(key, Math.max(0, (itemCounts.get(key) || 0) - used));
          }
          itemCounts.set(req.productId, Math.max(0, (itemCounts.get(req.productId) || 0) - used));
        }
      }
    }
  }

  const subtotalAfterCombos = Math.max(0, baseSubtotal - totalComboSavings);

  // 3. Evaluate Coupon Application
  let couponDiscount = 0;
  let appliedCouponResult: { code: string; discountPaise: number } | null = null;

  if (coupon && isScheduleLive(coupon, now)) {
    const meetsMinCart = !coupon.minCartPaise || subtotalAfterCombos >= coupon.minCartPaise;
    if (meetsMinCart) {
      if (coupon.discountType === "PERCENT" && coupon.valuePercent) {
        couponDiscount = Math.round((subtotalAfterCombos * coupon.valuePercent) / 100);
      } else if (coupon.discountType === "FLAT" && coupon.valuePaise) {
        couponDiscount = coupon.valuePaise;
      }

      if (coupon.maxDiscountPaise && couponDiscount > coupon.maxDiscountPaise) {
        couponDiscount = coupon.maxDiscountPaise;
      }

      couponDiscount = Math.min(subtotalAfterCombos, Math.max(0, couponDiscount));
      if (couponDiscount > 0) {
        appliedCouponResult = {
          code: coupon.code,
          discountPaise: couponDiscount,
        };
      }
    }
  }

  // 4. Evaluate Shipping
  // Free shipping if subtotal qualifies OR any active offer provides FREE_SHIPPING
  const hasFreeShippingOffer = activeOffers.some(
    (o) =>
      isScheduleLive(o, now) &&
      o.type === "FREE_SHIPPING" &&
      (!o.minCartPaise || subtotalAfterCombos >= o.minCartPaise),
  );

  const isShippingFree =
    items.length === 0 ||
    subtotalAfterCombos >= freeShippingThresholdPaise ||
    hasFreeShippingOffer;

  const shipping = isShippingFree ? 0 : baseShippingPaise;

  const totalPaise = Math.max(0, subtotalAfterCombos - couponDiscount + shipping);
  const totalSavings = mrpTotal - (totalPaise - shipping);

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

