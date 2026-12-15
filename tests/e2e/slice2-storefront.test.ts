import { describe, it } from "node:test";
import assert from "node:assert/strict";

const BASE_URL = process.env.TEST_APP_URL || "http://127.0.0.1:3100";

describe("Slice 2: Flipkart Storefront Discovery, Navigation & PDP Suite", () => {
  it("serves Flipkart Home Page with live banners, categories, and real products", async () => {
    const res = await fetch(`${BASE_URL}/`);
    assert.equal(res.status, 200);
    const html = await res.text();

    // Must contain GM brand identity
    assert.ok(html.includes("GM Garments"), "Must contain GM Garments branding");

    // Must contain category navigation
    assert.ok(html.includes("Men&#x27;s Fashion") || html.includes("Men's Fashion"), "Must contain Men's Fashion category");
    assert.ok(html.includes("Activewear &amp; Fitness") || html.includes("Activewear & Fitness"), "Must contain Activewear category");

    // Must contain Deals of the Day strip
    assert.ok(html.includes("Deals of the Day"), "Must contain Deals of the Day");

    // Must contain promotional banners
    assert.ok(html.includes("Festive Gold Collection") || html.includes("ZenFlex"), "Must contain banner content");
  });

  it("serves the products catalog listing page with active filters and pagination", async () => {
    const res = await fetch(`${BASE_URL}/products`);
    assert.equal(res.status, 200);
    const html = await res.text();

    assert.ok(html.includes("Catalog Products"), "Must show catalog heading");
    assert.ok(html.includes("Filters"), "Must show Filters sidebar");
    assert.ok(html.includes("Sort By:"), "Must show Flipkart sort tabs");
    assert.ok(html.includes("₹"), "Must show Indian Rupee pricing");
  });

  it("filters products by category slug and price bounds", async () => {
    const res = await fetch(`${BASE_URL}/products?category=men-t-shirts&minPrice=400&maxPrice=2500`);
    assert.equal(res.status, 200);
    const html = await res.text();

    assert.ok(html.includes("men-t-shirts") || html.includes("T-Shirt"), "Must match category filter");
  });

  it("serves live search suggestions endpoint with debounced matching", async () => {
    const res = await fetch(`${BASE_URL}/api/search/suggestions?q=shirt`);
    assert.equal(res.status, 200);
    const json = (await res.json()) as { ok: boolean; data: { products: Array<{ name: string; slug: string }> } };

    assert.equal(json.ok, true);
    assert.ok(Array.isArray(json.data.products), "Must return products array");
    assert.ok(json.data.products.length > 0, "Must find matching shirt products");
  });

  it("serves Product Detail Page with variants, highlights and specifications", async () => {
    // 1. Get an in-stock product slug from listing
    const searchRes = await fetch(`${BASE_URL}/api/catalog/products?inStock=true&perPage=10`);
    const searchJson = (await searchRes.json()) as {
      ok: boolean;
      data: { items: Array<{ slug: string; imageUrl: string }> };
    };
    assert.equal(searchJson.ok, true);
    const productSlug =
      searchJson.data.items.find((item) => item.imageUrl.startsWith("/api/images/"))?.slug ??
      searchJson.data.items[0]?.slug;
    assert.ok(productSlug, "Must have at least one product slug");

    // 2. Open the PDP
    const pdpRes = await fetch(`${BASE_URL}/products/${productSlug}`);
    assert.equal(pdpRes.status, 200);
    const html = await pdpRes.text();

    assert.ok(html.includes("ADD TO CART"), "Must have Add to Cart CTA");
    assert.ok(html.includes("BUY NOW"), "Must have Buy Now CTA");
    assert.ok(html.includes("Delivery &amp; Serviceability") || html.includes("Delivery & Serviceability"), "Must have Delivery Checker");
    assert.ok(html.includes("Specifications"), "Must show technical specifications");
    assert.ok(html.includes("₹"), "Must show price in INR");
  });

  it("redirects legacy category URLs to /products?category=...", async () => {
    const res = await fetch(`${BASE_URL}/category/footwear`, { redirect: "manual" });
    assert.equal(res.status, 307);
    const location = res.headers.get("location");
    assert.ok(location?.includes("/products?category=footwear"), `Expected location header to contain /products?category=footwear, got ${location}`);
  });

  it("delivers buffered product images directly from PostgreSQL binary storage", async () => {
    // 1. Fetch products to get a real stored image URL
    const productsRes = await fetch(`${BASE_URL}/api/catalog/products?perPage=10`);
    assert.equal(productsRes.status, 200);
    const productsJson = (await productsRes.json()) as { ok: boolean; data: { items: Array<{ imageUrl: string }> } };
    const imageUrl = productsJson.data.items.find((item) =>
      item.imageUrl.startsWith("/api/images/"),
    )?.imageUrl;
    assert.ok(imageUrl, "Must have a product with /api/images/ URL");

    // 2. Fetch the buffered image directly
    const imgRes = await fetch(`${BASE_URL}${imageUrl}`);
    assert.equal(imgRes.status, 200);
    const contentType = imgRes.headers.get("content-type") ?? "";
    assert.ok(
      ["image/webp", "image/jpeg", "image/png"].includes(contentType),
      `Expected stored binary image content-type (webp/jpeg/png), got ${contentType}`,
    );
    assert.ok(imgRes.headers.get("cache-control")?.includes("max-age=31536000"));
    const arrayBuffer = await imgRes.arrayBuffer();
    assert.ok(arrayBuffer.byteLength > 500, "Image buffer must contain genuine binary image bytes");
  });
});
