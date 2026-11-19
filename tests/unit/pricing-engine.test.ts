import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  evaluateProductPrice,
  evaluateCartPricing,
  isScheduleLive,
  type OfferRule,
  type ComboRule,
  type CouponRule,
} from "../../src/lib/pricing/calculator";

describe("Pricing Engine & Offers Module", () => {
  const now = new Date("2026-11-19T12:00:00Z");

  it("checks whether scheduled offers are active, expired, or pending", () => {
    const active = {
      isActive: true,
      startsAt: new Date("2026-11-01T00:00:00Z"),
      endsAt: new Date("2026-11-30T00:00:00Z"),
    };
    assert.equal(isScheduleLive(active, now), true);

    const expired = {
      isActive: true,
      startsAt: new Date("2026-10-01T00:00:00Z"),
      endsAt: new Date("2026-11-10T00:00:00Z"),
    };
    assert.equal(isScheduleLive(expired, now), false);

    const pending = {
      isActive: true,
      startsAt: new Date("2026-12-01T00:00:00Z"),
      endsAt: new Date("2026-12-31T00:00:00Z"),
    };
    assert.equal(isScheduleLive(pending, now), false);

    const disabled = {
      isActive: false,
      startsAt: new Date("2026-11-01T00:00:00Z"),
    };
    assert.equal(isScheduleLive(disabled, now), false);
  });

  it("evaluates percentage discount on a product with cap", () => {
    const offer: OfferRule = {
      id: "off_1",
      title: "20% Off Men's T-Shirts",
      type: "PERCENT",
      valuePercent: 20,
      maxDiscountPaise: 30000, // max ₹300 discount
      priority: 10,
      categoryIds: ["cat_tshirts"],
      startsAt: "2026-11-01",
      isActive: true,
    };

    const res = evaluateProductPrice({
      product: { id: "p1", categoryId: "cat_tshirts" },
      variant: { pricePaise: 100000, mrpPaise: 150000 }, // ₹1,000 price
      activeOffers: [offer],
      now,
    });

    // 20% of 100000 is 20000 (₹200) <= 30000 cap
    assert.equal(res.basePricePaise, 100000);
    assert.equal(res.finalPricePaise, 80000); // ₹800
    assert.equal(res.appliedOffer?.id, "off_1");
    assert.equal(res.appliedOffer?.discountPaise, 20000);

    // Test with expensive product hitting the cap
    const expensiveRes = evaluateProductPrice({
      product: { id: "p2", categoryId: "cat_tshirts" },
      variant: { pricePaise: 200000, mrpPaise: 300000 }, // ₹2,000 price
      activeOffers: [offer],
      now,
    });
    // 20% of 200000 is 40000, capped at 30000
    assert.equal(expensiveRes.finalPricePaise, 170000);
    assert.equal(expensiveRes.appliedOffer?.discountPaise, 30000);
  });

  it("resolves offer conflicts by selecting the best savings for the customer", () => {
    const offer20Percent: OfferRule = {
      id: "off_percent",
      title: "20% Off",
      type: "PERCENT",
      valuePercent: 20,
      priority: 5,
      appliesToAll: true,
      startsAt: "2026-11-01",
      isActive: true,
    };

    const offerFlat300: OfferRule = {
      id: "off_flat",
      title: "Flat ₹300 Off",
      type: "FLAT",
      valuePaise: 30000,
      priority: 2,
      appliesToAll: true,
      startsAt: "2026-11-01",
      isActive: true,
    };

    // On ₹1,000 item: 20% is ₹200, Flat is ₹300. Flat should win!
    const resLow = evaluateProductPrice({
      product: { id: "p1", categoryId: "cat_general" },
      variant: { pricePaise: 100000, mrpPaise: 150000 },
      activeOffers: [offer20Percent, offerFlat300],
      now,
    });
    assert.equal(resLow.appliedOffer?.id, "off_flat");
    assert.equal(resLow.finalPricePaise, 70000);

    // On ₹3,000 item: 20% is ₹600, Flat is ₹300. 20% should win!
    const resHigh = evaluateProductPrice({
      product: { id: "p2", categoryId: "cat_general" },
      variant: { pricePaise: 300000, mrpPaise: 400000 },
      activeOffers: [offer20Percent, offerFlat300],
      now,
    });
    assert.equal(resHigh.appliedOffer?.id, "off_percent");
    assert.equal(resHigh.finalPricePaise, 240000);
  });

  it("breaks tie in savings using priority", () => {
    const offerA: OfferRule = {
      id: "off_a",
      title: "Offer A",
      type: "FLAT",
      valuePaise: 20000,
      priority: 5,
      appliesToAll: true,
      startsAt: "2026-11-01",
      isActive: true,
    };

    const offerB: OfferRule = {
      id: "off_b",
      title: "Offer B High Priority",
      type: "FLAT",
      valuePaise: 20000,
      priority: 15,
      appliesToAll: true,
      startsAt: "2026-11-01",
      isActive: true,
    };

    const res = evaluateProductPrice({
      product: { id: "p1", categoryId: "cat_general" },
      variant: { pricePaise: 100000, mrpPaise: 150000 },
      activeOffers: [offerA, offerB],
      now,
    });
    assert.equal(res.appliedOffer?.id, "off_b");
  });

  it("detects and applies combo offer bundle savings in the cart", () => {
    const combo: ComboRule = {
      id: "combo_shirt_pant",
      title: "Shirt + Pant Surplus Duo",
      comboPricePaise: 149900, // ₹1,499 combo bundle price
      items: [
        { productId: "prod_shirt", quantity: 1 },
        { productId: "prod_pant", quantity: 1 },
      ],
      startsAt: "2026-11-01",
      isActive: true,
    };

    const cartItems = [
      {
        id: "ci_1",
        productId: "prod_shirt",
        variantId: "v_shirt_m",
        categoryId: "cat_shirts",
        unitPricePaise: 99900, // ₹999
        unitMrpPaise: 159900,
        quantity: 1,
      },
      {
        id: "ci_2",
        productId: "prod_pant",
        variantId: "v_pant_32",
        categoryId: "cat_trousers",
        unitPricePaise: 129900, // ₹1,299
        unitMrpPaise: 219900,
        quantity: 1,
      },
    ];

    // Total base: 99900 + 129900 = 229800 (₹2,298).
    // Combo price: 149900 (₹1,499).
    // Savings: 229800 - 149900 = 79900 (₹799 savings).
    const pricing = evaluateCartPricing({
      items: cartItems,
      activeOffers: [],
      activeCombos: [combo],
      now,
    });

    assert.equal(pricing.combos.length, 1);
    assert.equal(pricing.combos[0]?.comboId, "combo_shirt_pant");
    assert.equal(pricing.combos[0]?.savingsPaise, 79900);
    assert.equal(pricing.comboSavingsPaise, 79900);
    assert.equal(pricing.subtotalPaise, 149900);
    // Over ₹999 free shipping
    assert.equal(pricing.isShippingFree, true);
    assert.equal(pricing.totalPaise, 149900);
  });

  it("applies stackable coupon code and enforces minimum cart value", () => {
    const coupon: CouponRule = {
      code: "FESTIVE10",
      discountType: "PERCENT",
      valuePercent: 10,
      minCartPaise: 100000, // Min ₹1,000 cart
      maxDiscountPaise: 50000, // Max ₹500
      isActive: true,
      startsAt: "2026-11-01",
    };

    const cartItems = [
      {
        id: "ci_1",
        productId: "prod_1",
        variantId: "v_1",
        categoryId: "cat_1",
        unitPricePaise: 150000, // ₹1,500 cart
        unitMrpPaise: 200000,
        quantity: 1,
      },
    ];

    const pricing = evaluateCartPricing({
      items: cartItems,
      activeOffers: [],
      coupon,
      now,
    });

    // 10% of 150000 is 15000 (₹150)
    assert.equal(pricing.appliedCoupon?.code, "FESTIVE10");
    assert.equal(pricing.couponDiscountPaise, 15000);
    assert.equal(pricing.totalPaise, 135000); // 150000 - 15000
  });

  it("rejects coupon if cart subtotal is below minimum spend", () => {
    const coupon: CouponRule = {
      code: "BIGSPENDER",
      discountType: "FLAT",
      valuePaise: 20000,
      minCartPaise: 200000, // ₹2,000 min
      isActive: true,
      startsAt: "2026-11-01",
    };

    const cartItems = [
      {
        id: "ci_1",
        productId: "prod_1",
        variantId: "v_1",
        categoryId: "cat_1",
        unitPricePaise: 120000, // ₹1,200 < ₹2,000
        unitMrpPaise: 180000,
        quantity: 1,
      },
    ];

    const pricing = evaluateCartPricing({
      items: cartItems,
      activeOffers: [],
      coupon,
      now,
    });

    assert.equal(pricing.appliedCoupon, null);
    assert.equal(pricing.couponDiscountPaise, 0);
  });
});

