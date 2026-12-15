import { describe, it } from "node:test";
import assert from "node:assert/strict";

const BASE_URL = process.env.TEST_APP_URL || "http://127.0.0.1:3000";
const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || "owner@gmgarments.local";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || "ChangeMe-Phase2!123";

type Envelope<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } };

async function api<T>(
  path: string,
  init: RequestInit & { cookie?: string } = {},
): Promise<{ status: number; body: Envelope<T> }> {
  const { cookie, ...rest } = init;
  const response = await fetch(`${BASE_URL}${path}`, {
    ...rest,
    headers: {
      ...(rest.body ? { "Content-Type": "application/json" } : {}),
      ...(rest.method && rest.method !== "GET" ? { Origin: BASE_URL } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...(rest.headers ?? {}),
    },
  });

  return { status: response.status, body: (await response.json()) as Envelope<T> };
}

async function adminCookie(): Promise<string> {
  const response = await fetch(`${BASE_URL}/api/admin/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: BASE_URL },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });

  assert.equal(response.status, 200, "Admin login must succeed");
  const setCookie = response.headers.get("set-cookie");
  const match = setCookie?.match(/gm_admin_session=([^;]+)/);
  assert.ok(match, "Admin session cookie must be set");
  return `gm_admin_session=${match[1]}`;
}

describe("Slice 1: Catalog listing, search and admin lifecycle", () => {
  it("returns a nested category tree with published counts", async () => {
    const { status, body } = await api<
      { items: { slug: string; productCount: number; children: unknown[] }[] }
    >("/api/catalog/categories");

    assert.equal(status, 200);
    assert.ok(body.ok);
    assert.ok(body.data.items.length >= 5, "Expected root categories");
    const root = body.data.items.find((item) => item.slug === "men");
    assert.ok(root, "Expected the men's category");
    assert.ok(root.productCount > 0, "Root counts include descendants");
    assert.ok(root.children.length > 0, "Root categories have children");
  });

  it("paginates and filters the published listing", async () => {
    const first = await api<{
      items: { name: string; minPricePaise: number }[];
      total: number;
      totalPages: number;
    }>("/api/catalog/products?perPage=5&page=1&sort=price-asc");

    assert.equal(first.status, 200);
    assert.ok(first.body.ok);
    assert.equal(first.body.data.items.length, 5);
    assert.ok(first.body.data.total >= 1000);
    assert.ok(first.body.data.totalPages >= 200);

    const prices = first.body.data.items.map((item) => item.minPricePaise);
    const sorted = [...prices].sort((a, b) => a - b);
    assert.deepEqual(prices, sorted, "Price ascending sort must hold");

    const filtered = await api<{ items: { name: string }[]; total: number }>(
      "/api/catalog/products?category=footwear&perPage=4",
    );
    assert.ok(filtered.body.ok);
    assert.ok(filtered.body.data.total > 0, "Footwear must have products");
  });

  it("searches by term and returns suggestions", async () => {
    const search = await api<{ items: { name: string }[]; total: number }>(
      "/api/catalog/products?q=shirt&perPage=10",
    );
    assert.ok(search.body.ok);
    assert.ok(search.body.data.total > 0);

    const suggestions = await api<{
      products: unknown[];
      categories: unknown[];
      brands: unknown[];
    }>("/api/search/suggestions?q=shirt");
    assert.equal(suggestions.status, 200);
    assert.ok(suggestions.body.ok);
    assert.ok(suggestions.body.data.products.length > 0);

    const blank = await api("/api/search/suggestions?q=");
    assert.equal(blank.status, 422, "Empty search terms are rejected");
  });

  it("serves a published product with variants and breadcrumbs", async () => {
    const listing = await api<{ items: { slug: string; imageUrl: string }[] }>(
      "/api/catalog/products?perPage=10",
    );
    assert.ok(listing.body.ok);
    const target =
      listing.body.data.items.find((item) => item.imageUrl.startsWith("/api/images/")) ??
      listing.body.data.items[0]!;
    const slug = target.slug;

    const detail = await api<{
      product: {
        slug: string;
        images: unknown[];
        variants: { id: string; inStock: boolean }[];
        breadcrumbs: unknown[];
        category: { slug: string };
      };
    }>(`/api/catalog/products/${slug}`);

    assert.equal(detail.status, 200);
    assert.ok(detail.body.ok);
    assert.equal(detail.body.data.product.slug, slug);
    assert.ok(detail.body.data.product.images.length > 0);
    assert.ok(detail.body.data.product.variants.length > 0);
    assert.ok(detail.body.data.product.breadcrumbs.length > 0);

    const missing = await api("/api/catalog/products/definitely-not-a-product");
    assert.equal(missing.status, 404);
  });

  it("rejects catalogue writes without an admin session or from another origin", async () => {
    const unauthorised = await api("/api/admin/products", {
      method: "POST",
      body: JSON.stringify({}),
    });
    assert.equal(unauthorised.status, 401);

    const admin = await adminCookie();
    const crossOrigin = await fetch(`${BASE_URL}/api/admin/products`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://evil.test",
        Cookie: admin,
      },
      body: JSON.stringify({}),
    });
    assert.equal(crossOrigin.status, 403);

    const invalid = await api("/api/admin/products", {
      method: "POST",
      cookie: admin,
      body: JSON.stringify({ name: "x" }),
    });
    assert.equal(invalid.status, 422);
  });

  it("runs the admin product lifecycle end to end", async () => {
    const cookie = await adminCookie();
    const suffix = Date.now().toString(36);

    const category = await api<{ id: string; path: string }>("/api/admin/categories", {
      method: "POST",
      cookie,
      body: JSON.stringify({ name: `Test Category ${suffix}`, parentId: null, position: 99 }),
    });
    assert.equal(category.status, 201);
    assert.ok(category.body.ok);
    const categoryId = category.body.data.id;
    assert.ok(category.body.data.path.startsWith("/test-category-"));

    const brand = await api<{ id: string }>("/api/admin/brands", {
      method: "POST",
      cookie,
      body: JSON.stringify({ name: `Test Brand ${suffix}` }),
    });
    assert.equal(brand.status, 201);
    assert.ok(brand.body.ok);

    const product = await api<{ id: string; slug: string; status: string }>(
      "/api/admin/products",
      {
        method: "POST",
        cookie,
        body: JSON.stringify({
          name: `Test Product ${suffix}`,
          categoryId,
          brandId: brand.body.data.id,
          description: "Lifecycle test product",
          status: "DRAFT",
          tags: ["test-tag"],
          variants: [
            { size: "M", pricePaise: 99900, mrpPaise: 149900, onHand: 5 },
            { size: "L", pricePaise: 109900, mrpPaise: 149900, onHand: 3 },
          ],
        }),
      },
    );
    assert.equal(product.status, 201);
    assert.ok(product.body.ok);
    const productId = product.body.data.id;

    const draftDetail = await api<{ status: string; totalStock: number }>(
      `/api/admin/products/${productId}`,
      { cookie },
    );
    assert.ok(draftDetail.body.ok);
    assert.equal(draftDetail.body.data.status, "DRAFT");
    assert.equal(draftDetail.body.data.totalStock, 8);

    const hidden = await api(`/api/catalog/products/${product.body.data.slug}`);
    assert.equal(hidden.status, 404, "Draft products are not publicly visible");

    const publish = await api<{ status: string }>(
      `/api/admin/products/${productId}/status`,
      { method: "POST", cookie, body: JSON.stringify({ status: "PUBLISHED" }) },
    );
    assert.ok(publish.body.ok);
    assert.equal(publish.body.data.status, "PUBLISHED");

    const visible = await api<{ product: { variants: { inStock: boolean }[] } }>(
      `/api/catalog/products/${product.body.data.slug}`,
    );
    assert.equal(visible.status, 200);

    const detail = await api<{
      variants: { id: string; onHand: number }[];
    }>(`/api/admin/products/${productId}`, { cookie });
    assert.ok(detail.body.ok);
    const variant = detail.body.data.variants[0]!;

    const adjust = await api<{ onHand: number }>(
      `/api/admin/variants/${variant.id}/inventory`,
      { method: "POST", cookie, body: JSON.stringify({ mode: "DELTA", quantity: -5 }) },
    );
    assert.ok(adjust.body.ok);
    assert.equal(adjust.body.data.onHand, 0);

    const image = await api<{ id: string }>(`/api/admin/products/${productId}/images`, {
      method: "POST",
      cookie,
      body: JSON.stringify({
        publicId: "local:/placeholder-product.svg",
        width: 800,
        height: 800,
        altText: "Lifecycle test image",
        isPrimary: true,
      }),
    });
    assert.equal(image.status, 201);

    const removeProduct = await api(`/api/admin/products/${productId}`, {
      method: "DELETE",
      cookie,
    });
    assert.ok(removeProduct.body.ok);

    const removeCategory = await api(`/api/admin/categories/${categoryId}`, {
      method: "DELETE",
      cookie,
    });
    assert.ok(removeCategory.body.ok);

    const removeBrand = await api(`/api/admin/brands/${brand.body.data.id}`, {
      method: "DELETE",
      cookie,
    });
    assert.ok(removeBrand.body.ok);
  });
});
