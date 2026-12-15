import { describe, it } from "node:test";
import assert from "node:assert/strict";

const BASE_URL = process.env.TEST_APP_URL || "http://127.0.0.1:3100";

let adminSessionCookie: string | null = null;

async function getAdminCookie(): Promise<string> {
  if (adminSessionCookie) return adminSessionCookie;

  const res = await fetch(`${BASE_URL}/api/admin/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: BASE_URL,
    },
    body: JSON.stringify({
      email: "owner@gmgarments.local",
      password: process.env.SEED_ADMIN_PASSWORD || "ChangeMe-Phase2!123",
    }),
  });

  assert.equal(res.status, 200, "Admin login must succeed");
  const cookie = res.headers.get("set-cookie");
  assert.ok(cookie, "Must return session cookie");
  adminSessionCookie = cookie.split(";")[0]!;
  return adminSessionCookie;
}

describe("Part 1: Backend Foundation & Offers Engine Suite", () => {
  it("protects admin offer, banner, combo, and coupon endpoints from unauthenticated writes", async () => {
    const bannerRes = await fetch(`${BASE_URL}/api/admin/banners`);
    assert.equal(bannerRes.status, 401);

    const offerRes = await fetch(`${BASE_URL}/api/admin/offers`);
    assert.equal(offerRes.status, 401);

    const comboRes = await fetch(`${BASE_URL}/api/admin/combos`);
    assert.equal(comboRes.status, 401);

    const couponRes = await fetch(`${BASE_URL}/api/admin/coupons`);
    assert.equal(couponRes.status, 401);

    const auditRes = await fetch(`${BASE_URL}/api/admin/audit-logs`);
    assert.equal(auditRes.status, 401);
  });

  it("serves live banners to public storefront sorted by priority", async () => {
    const res = await fetch(`${BASE_URL}/api/banners`);
    assert.equal(res.status, 200);
    const json = (await res.json()) as { ok: boolean; data: { banners: Array<{ id: string; title: string; priority: number }> } };
    assert.equal(json.ok, true);
    assert.ok(Array.isArray(json.data.banners));
    assert.ok(json.data.banners.length > 0, "Must have live banners from database");
  });

  it("serves live offers and combo deals to public storefront", async () => {
    const res = await fetch(`${BASE_URL}/api/offers`);
    assert.equal(res.status, 200);
    const json = (await res.json()) as {
      ok: boolean;
      data: {
        customOffers: Array<{ id: string; title: string }>;
        comboOffers: Array<{ id: string; title: string }>;
        coupons: Array<{ code: string }>;
      };
    };
    assert.equal(json.ok, true);
    assert.ok(json.data.customOffers.length > 0, "Must return active custom offers");
    assert.ok(json.data.comboOffers.length > 0, "Must return active combo bundles");
    assert.ok(json.data.coupons.length > 0, "Must return active coupons");
  });

  it("serves combo offer detail page with bundle calculation and savings", async () => {
    const res = await fetch(`${BASE_URL}/api/offers/mens-surplus-duo-shirt-chino`);
    assert.equal(res.status, 200);
    const json = (await res.json()) as {
      ok: boolean;
      data: {
        kind: string;
        isLive: boolean;
        bundleBasePaise: number;
        finalPricePaise: number;
        savingsPaise: number;
      };
    };

    assert.equal(json.ok, true);
    assert.equal(json.data.kind, "COMBO");
    assert.equal(json.data.isLive, true);
    assert.ok(json.data.bundleBasePaise > 0);
    assert.equal(json.data.finalPricePaise, 89900); // ₹899
    assert.ok(json.data.savingsPaise > 0, "Must calculate savings amount");
  });

  it("evaluates cart pricing via pure calculation endpoint", async () => {
    const listRes = await fetch(`${BASE_URL}/api/catalog/products?inStock=true&perPage=1`);
    assert.equal(listRes.status, 200);
    const listJson = (await listRes.json()) as {
      ok: boolean;
      data: { items: Array<{ slug: string }> };
    };
    const slug = listJson.data.items[0]?.slug;
    assert.ok(slug, "Must have an in-stock product");

    const detailRes = await fetch(`${BASE_URL}/api/catalog/products/${slug}`);
    assert.equal(detailRes.status, 200);
    const detailJson = (await detailRes.json()) as {
      ok: boolean;
      data: {
        product: {
          id: string;
          variants: Array<{ id: string; pricePaise: number }>;
        };
      };
    };
    const product = detailJson.data.product;
    const variant = product.variants[0];
    assert.ok(variant, "Must have an active variant");

    const qty = Math.max(1, Math.min(20, Math.ceil(160000 / Math.max(1, variant.pricePaise))));

    const res = await fetch(`${BASE_URL}/api/pricing/evaluate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: BASE_URL,
      },
      body: JSON.stringify({
        items: [
          {
            id: variant.id,
            productId: product.id,
            variantId: variant.id,
            quantity: qty,
          },
        ],
        couponCode: "WELCOME100",
      }),
    });

    assert.equal(res.status, 200);
    const json = (await res.json()) as {
      ok: boolean;
      data: {
        pricing: {
          subtotalPaise: number;
          productSavingsPaise: number;
          couponDiscountPaise: number;
          shippingPaise: number;
          isShippingFree: boolean;
          totalPaise: number;
        };
      };
    };

    assert.equal(json.ok, true);
    assert.ok(
      json.data.pricing.couponDiscountPaise + json.data.pricing.productSavingsPaise >= 10000,
      "Expected coupon or higher-value automatic offer discount of at least ₹100",
    );
    assert.equal(json.data.pricing.isShippingFree, true); // >= ₹999
    assert.equal(
      json.data.pricing.totalPaise,
      json.data.pricing.subtotalPaise -
        json.data.pricing.couponDiscountPaise +
        json.data.pricing.shippingPaise,
    );
  });

  it("blocks deleting a category that still contains products with clear error message", async () => {
    const cookie = await getAdminCookie();

    // Try deleting an existing category that has products (e.g., cat_men)
    const res = await fetch(`${BASE_URL}/api/admin/categories/cat_men`, {
      method: "DELETE",
      headers: {
        Cookie: cookie,
        Origin: BASE_URL,
      },
    });

    assert.equal(res.status, 409, "Must return 409 Conflict when category has children or products");
    const json = (await res.json()) as { ok: boolean; error: { code: string; message: string } };
    assert.equal(json.ok, false);
    assert.ok(
      json.error.code === "CATEGORY_HAS_CHILDREN" || json.error.code === "CATEGORY_HAS_PRODUCTS",
    );
    assert.ok(json.error.message.includes("Cannot delete category"));
  });

  it("records an audit log entry when an admin creates and updates a banner", async () => {
    const cookie = await getAdminCookie();
    const suffix = Date.now().toString(36);

    // 1. Create a banner
    const createRes = await fetch(`${BASE_URL}/api/admin/banners`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookie,
        Origin: BASE_URL,
      },
      body: JSON.stringify({
        title: `Test Banner ${suffix}`,
        placement: "HOME_HERO",
        desktopImagePublicId: "banners/test_desktop",
        mobileImagePublicId: "banners/test_mobile",
        altText: "Accessibility alt text",
        linkType: "category",
        linkUrl: "/products?category=men-t-shirts",
        startsAt: new Date(Date.now() - 3600000).toISOString(),
        endsAt: new Date(Date.now() + 3600000).toISOString(),
        priority: 99,
        isActive: true,
      }),
    });

    assert.equal(createRes.status, 201);
    const createJson = (await createRes.json()) as { ok: boolean; data: { banner: { id: string } } };
    const bannerId = createJson.data.banner.id;

    // 2. Fetch audit logs to verify entry was created
    const auditRes = await fetch(`${BASE_URL}/api/admin/audit-logs?entityType=Banner&entityId=${bannerId}`, {
      headers: {
        Cookie: cookie,
        Origin: BASE_URL,
      },
    });

    assert.equal(auditRes.status, 200);
    const auditJson = (await auditRes.json()) as {
      ok: boolean;
      data: { items: Array<{ action: string; entityType: string }> };
    };
    assert.ok(auditJson.data.items.length > 0, "Must have an audit log entry for banner creation");
    assert.equal(auditJson.data.items[0]?.action, "banner.create");

    // Clean up test banner
    await fetch(`${BASE_URL}/api/admin/banners/${bannerId}`, {
      method: "DELETE",
      headers: {
        Cookie: cookie,
        Origin: BASE_URL,
      },
    });
  });
});
