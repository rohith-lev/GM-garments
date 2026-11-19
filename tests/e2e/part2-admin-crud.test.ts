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

describe("Part 2: Products & Categories Admin CRUD Suite", () => {
  let createdRootCatId: string;
  let createdChildCatId: string;
  let createdProductId: string;
  let duplicatedProductId: string;

  it("1. Creates parent and child categories, verifies tree and cycle prevention", async () => {
    const cookie = await getAdminCookie();
    const tag = Date.now().toString(36);

    // Create root category
    const rootRes = await fetch(`${BASE_URL}/api/admin/categories`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookie,
        Origin: BASE_URL,
      },
      body: JSON.stringify({
        name: `Test Root Category ${tag}`,
        slug: `test-root-${tag}`,
        description: "Root category for CRUD tests",
        isActive: true,
        showInNav: true,
        position: 99,
      }),
    });

    assert.equal(rootRes.status, 201, "Root category creation must return 201");
    const rootJson = await rootRes.json();
    assert.equal(rootJson.ok, true);
    createdRootCatId = rootJson.data.id;
    assert.ok(createdRootCatId);

    // Create child category
    const childRes = await fetch(`${BASE_URL}/api/admin/categories`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookie,
        Origin: BASE_URL,
      },
      body: JSON.stringify({
        name: `Test Child Category ${tag}`,
        slug: `test-child-${tag}`,
        parentId: createdRootCatId,
        description: "Child category for CRUD tests",
        isActive: true,
        showInNav: true,
        position: 0,
      }),
    });

    assert.equal(childRes.status, 201, "Child category creation must return 201");
    const childJson = await childRes.json();
    assert.equal(childJson.ok, true);
    createdChildCatId = childJson.data.id;
    assert.ok(createdChildCatId);

    // Cycle Prevention: moving root under its own child MUST fail with 422
    const cycleRes = await fetch(`${BASE_URL}/api/admin/categories/${createdRootCatId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookie,
        Origin: BASE_URL,
      },
      body: JSON.stringify({
        parentId: createdChildCatId,
      }),
    });

    assert.equal(cycleRes.status, 422, "Circular category hierarchy must be rejected with 422");
  });

  it("2. Reorders categories via bulk reorder endpoint", async () => {
    const cookie = await getAdminCookie();

    const res = await fetch(`${BASE_URL}/api/admin/categories/reorder`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookie,
        Origin: BASE_URL,
      },
      body: JSON.stringify({
        items: [
          { id: createdChildCatId, position: 5, parentId: createdRootCatId },
        ],
      }),
    });

    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.ok, true);
    assert.equal(json.data.reordered, true);
  });

  it("3. Creates a new product with multiple variants, inventory, and specifications", async () => {
    const cookie = await getAdminCookie();
    const tag = Date.now().toString(36);

    const res = await fetch(`${BASE_URL}/api/admin/products`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookie,
        Origin: BASE_URL,
      },
      body: JSON.stringify({
        name: `Premium Tirupur Cotton Shirt ${tag}`,
        slug: `tirupur-cotton-shirt-${tag}`,
        categoryId: createdChildCatId,
        description: "Finest combed cotton woven in Tirupur surplus mills.",
        highlights: ["100% Combed Cotton", "Export surplus premium grade"],
        specifications: { Fabric: "Cotton", Weave: "Oxford" },
        status: "DRAFT",
        isFeatured: true,
        tags: ["cotton", "shirt", "surplus"],
        variants: [
          {
            sku: `GM-SHIRT-M-${tag.toUpperCase()}`,
            size: "M",
            colorName: "Navy Blue",
            colorHex: "#000080",
            pricePaise: 89900,
            mrpPaise: 149900,
            onHand: 40,
            lowStockThreshold: 5,
            isActive: true,
          },
          {
            sku: `GM-SHIRT-L-${tag.toUpperCase()}`,
            size: "L",
            colorName: "Navy Blue",
            colorHex: "#000080",
            pricePaise: 99900,
            mrpPaise: 169900,
            onHand: 25,
            lowStockThreshold: 5,
            isActive: true,
          },
        ],
      }),
    });

    assert.equal(res.status, 201, "Product creation must return 201");
    const json = await res.json();
    assert.equal(json.ok, true);
    createdProductId = json.data.id;
    assert.ok(createdProductId);
  });

  it("4. Retrieves product details and verifies server-side list filters", async () => {
    const cookie = await getAdminCookie();

    // Verify detail retrieval
    const detailRes = await fetch(`${BASE_URL}/api/admin/products/${createdProductId}`, {
      headers: { Cookie: cookie },
    });
    assert.equal(detailRes.status, 200);
    const detailJson = await detailRes.json();
    assert.equal(detailJson.ok, true);
    assert.equal(detailJson.data.id, createdProductId);
    assert.equal(detailJson.data.variants.length, 2);
    assert.equal(detailJson.data.specifications.Fabric, "Cotton");

    // Verify list search and category filter
    const listRes = await fetch(
      `${BASE_URL}/api/admin/products?categoryId=${createdChildCatId}&perPage=10`,
      { headers: { Cookie: cookie } },
    );
    assert.equal(listRes.status, 200);
    const listJson = await listRes.json();
    assert.equal(listJson.ok, true);
    assert.ok(listJson.data.items.some((item: any) => item.id === createdProductId));
  });

  it("5. Updates product attributes and changes status to PUBLISHED", async () => {
    const cookie = await getAdminCookie();

    const updateRes = await fetch(`${BASE_URL}/api/admin/products/${createdProductId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookie,
        Origin: BASE_URL,
      },
      body: JSON.stringify({
        description: "Updated description with export-grade fabric details.",
      }),
    });
    assert.equal(updateRes.status, 200);

    const statusRes = await fetch(`${BASE_URL}/api/admin/products/${createdProductId}/status`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookie,
        Origin: BASE_URL,
      },
      body: JSON.stringify({ status: "PUBLISHED" }),
    });
    assert.equal(statusRes.status, 200);
    const statusJson = await statusRes.json();
    assert.equal(statusJson.data.status, "PUBLISHED");
  });

  it("6. Duplicates product and verifies new draft copy with distinct slug", async () => {
    const cookie = await getAdminCookie();

    const dupRes = await fetch(`${BASE_URL}/api/admin/products/${createdProductId}/duplicate`, {
      method: "POST",
      headers: {
        Cookie: cookie,
        Origin: BASE_URL,
      },
    });

    assert.equal(dupRes.status, 201);
    const dupJson = await dupRes.json();
    assert.equal(dupJson.ok, true);
    duplicatedProductId = dupJson.data.id;
    assert.ok(duplicatedProductId);
    assert.notEqual(duplicatedProductId, createdProductId);
    assert.ok(dupJson.data.slug.includes("-copy"));
  });

  it("7. Executes bulk operations: publish, price % update, and soft delete", async () => {
    const cookie = await getAdminCookie();

    // Bulk price update (+10%)
    const priceRes = await fetch(`${BASE_URL}/api/admin/products/bulk`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookie,
        Origin: BASE_URL,
      },
      body: JSON.stringify({
        action: "update_price_percent",
        productIds: [duplicatedProductId],
        percentChange: 10,
      }),
    });
    assert.equal(priceRes.status, 200);

    // Bulk delete (soft delete)
    const delRes = await fetch(`${BASE_URL}/api/admin/products/bulk`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookie,
        Origin: BASE_URL,
      },
      body: JSON.stringify({
        action: "delete",
        productIds: [duplicatedProductId],
      }),
    });
    assert.equal(delRes.status, 200);
  });

  it("8. Bulk CSV template and import with validation and row-level error reporting", async () => {
    const cookie = await getAdminCookie();

    // 1. Download template
    const templateRes = await fetch(`${BASE_URL}/api/admin/bulk/template`, {
      headers: { Cookie: cookie },
    });
    assert.equal(templateRes.status, 200);
    const contentType = templateRes.headers.get("content-type") || "";
    assert.ok(contentType.includes("text/csv"));

    // 2. CSV Import with 1 valid row and 1 invalid row (invalid category slug)
    const tag = Date.now().toString(36);
    const csvData = [
      "Name,CategorySlug,BrandName,Description,SKU,Size,Color,ColorHex,PriceRupees,MRPRupees,Stock,Status",
      `"Bulk Import Item ${tag}","cat_men_tshirts","GM Surplus","Bulk test item","BLK-IMP-${tag}-M","M","White","#FFFFFF",699,999,20,"PUBLISHED"`,
      `"Invalid Category Item ${tag}","non-existent-category-slug","GM Surplus","Should fail","BLK-FAIL-${tag}","L","Black","#000000",799,999,10,"DRAFT"`,
    ].join("\n");

    const importRes = await fetch(`${BASE_URL}/api/admin/bulk/import`, {
      method: "POST",
      headers: {
        "Content-Type": "text/csv",
        Cookie: cookie,
        Origin: BASE_URL,
      },
      body: csvData,
    });

    assert.equal(importRes.status, 200);
    const importJson = await importRes.json();
    assert.equal(importJson.ok, true);
    assert.equal(importJson.data.importedCount, 1, "Exactly 1 valid row should be imported");
    assert.equal(importJson.data.errors.length, 1, "Exactly 1 invalid row should report error");
    assert.equal(importJson.data.errors[0].row, 3, "Row 3 should be reported as failed");
    assert.ok(importJson.data.errors[0].error.includes("Invalid CategorySlug"));

    // Clean up imported test product so database invariants remain pristine
    const listRes = await fetch(`${BASE_URL}/api/admin/products?q=BLK-IMP-${tag}`, {
      headers: { Cookie: cookie },
    });
    if (listRes.ok) {
      const listJson = await listRes.json();
      const imported = listJson.data?.items?.[0];
      if (imported?.id) {
        await fetch(`${BASE_URL}/api/admin/products/${imported.id}`, {
          method: "DELETE",
          headers: { Cookie: cookie, Origin: BASE_URL },
        });
      }
    }
  });

  it("9. Enforces soft delete constraints on categories containing products or children", async () => {
    const cookie = await getAdminCookie();

    // Deleting root category should FAIL (409) because child category exists
    const failRootDel = await fetch(`${BASE_URL}/api/admin/categories/${createdRootCatId}`, {
      method: "DELETE",
      headers: {
        Cookie: cookie,
        Origin: BASE_URL,
      },
    });
    assert.equal(failRootDel.status, 409, "Parent category with children cannot be deleted");

    // Deleting child category should FAIL (409) because active product exists
    const failChildDel = await fetch(`${BASE_URL}/api/admin/categories/${createdChildCatId}`, {
      method: "DELETE",
      headers: {
        Cookie: cookie,
        Origin: BASE_URL,
      },
    });
    assert.equal(failChildDel.status, 409, "Category with active products cannot be deleted");

    // Delete the product first
    const delProd = await fetch(`${BASE_URL}/api/admin/products/${createdProductId}`, {
      method: "DELETE",
      headers: {
        Cookie: cookie,
        Origin: BASE_URL,
      },
    });
    assert.equal(delProd.status, 200);

    // Now deleting child category succeeds
    const delChild = await fetch(`${BASE_URL}/api/admin/categories/${createdChildCatId}`, {
      method: "DELETE",
      headers: {
        Cookie: cookie,
        Origin: BASE_URL,
      },
    });
    assert.equal(delChild.status, 200);

    // Now deleting root category succeeds
    const delRoot = await fetch(`${BASE_URL}/api/admin/categories/${createdRootCatId}`, {
      method: "DELETE",
      headers: {
        Cookie: cookie,
        Origin: BASE_URL,
      },
    });
    assert.equal(delRoot.status, 200);
  });
});
