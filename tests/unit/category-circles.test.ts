import test, { describe } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_CATEGORY_CIRCLES } from "@/lib/catalog/category-circles-data";

describe("Flipkart-Style Category Circles", () => {
  test("defines exactly 12 curated category circles", () => {
    assert.strictEqual(DEFAULT_CATEGORY_CIRCLES.length, 12);
  });

  test("contains essential categories: Top Offers, Men, Women, T-Shirts, Shirts, Activewear, Footwear, Yoga Mats, Bags, Combos", () => {
    const ids = DEFAULT_CATEGORY_CIRCLES.map((c) => c.id);
    assert.ok(ids.includes("top-offers"), "missing top offers");
    assert.ok(ids.includes("men"), "missing men");
    assert.ok(ids.includes("women"), "missing women");
    assert.ok(ids.includes("men-t-shirts"), "missing t-shirts");
    assert.ok(ids.includes("gym-wear"), "missing gym wear");
    assert.ok(ids.includes("yoga-mats"), "missing yoga mats");
    assert.ok(ids.includes("footwear"), "missing footwear");
    assert.ok(ids.includes("bags"), "missing bags");
    assert.ok(ids.includes("combos"), "missing combos");
  });

  test("all items have valid names, image paths, and navigation routes", () => {
    for (const item of DEFAULT_CATEGORY_CIRCLES) {
      assert.ok(item.name.length > 0, "name is empty");
      assert.ok(
        item.href.startsWith("/offers") || item.href.startsWith("/products"),
        `invalid route: ${item.href}`
      );
      assert.ok(
        item.imageUrl.startsWith("/") || item.imageUrl.startsWith("http"),
        `invalid image url: ${item.imageUrl}`
      );
    }
  });

  test("special offer cards have badges and offer styling flags", () => {
    const topOffers = DEFAULT_CATEGORY_CIRCLES.find((c) => c.id === "top-offers");
    assert.ok(topOffers);
    assert.strictEqual(topOffers.isOffer, true);
    assert.strictEqual(topOffers.badge, "HOT");

    const combos = DEFAULT_CATEGORY_CIRCLES.find((c) => c.id === "combos");
    assert.ok(combos);
    assert.strictEqual(combos.isOffer, true);
  });

  test("validates category circle create schema with Zod", async () => {
    const { categoryCircleCreateSchema } = await import("@/lib/validation/category-circles");
    const valid = categoryCircleCreateSchema.safeParse({
      name: "Kids Wear",
      href: "/products?category=kids",
      imageUrl: "/brand/gm-official-badge-cropped.png",
      subtitle: "From ₹149",
      badge: "NEW",
      isOffer: false,
      priority: 50,
      isActive: true,
    });
    assert.ok(valid.success);

    const invalid = categoryCircleCreateSchema.safeParse({
      name: "X", // too short
      href: "",
      imageUrl: "",
    });
    assert.strictEqual(invalid.success, false);
  });
});
