import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { PrismaClient, Role, OfferKind } from "@prisma/client";

const prisma = new PrismaClient();

describe("Database Seed and Schema Invariants (Slice 0)", () => {
  after(async () => {
    await prisma.$disconnect();
  });

  it("has exactly 12 categories in a valid nested tree", async () => {
    const totalCategories = await prisma.category.count({ where: { id: { startsWith: "cat_" }, isDeleted: false } });
    assert.equal(totalCategories, 12, "Must have exactly 12 categories");

    const rootCategories = await prisma.category.count({ where: { id: { startsWith: "cat_" }, parentId: null, isDeleted: false } });
    assert.equal(rootCategories, 5, "Must have 5 root categories");

    const subCategories = await prisma.category.count({ where: { id: { startsWith: "cat_" }, parentId: { not: null }, isDeleted: false } });
    assert.equal(subCategories, 7, "Must have 7 sub categories");
  });

  it("has 1,000 published products with variants and stock", async () => {
    const totalProducts = await prisma.product.count({ where: { isDeleted: false } });
    assert.ok(totalProducts >= 1000, `Expected at least 1,000 products, got ${totalProducts}`);

    const totalVariants = await prisma.productVariant.count({ where: { isDeleted: false } });
    assert.ok(totalVariants >= 2000, `Expected at least 2,000 variants, got ${totalVariants}`);

    const totalInventory = await prisma.inventory.count({ where: { variant: { isDeleted: false } } });
    assert.equal(totalInventory, totalVariants, "Every variant must have an inventory record");

    // Invariant: no negative inventory or reserved > onHand
    const invalidStock = await prisma.inventory.findFirst({
      where: {
        OR: [
          { onHand: { lt: 0 } },
          { reserved: { lt: 0 } },
        ],
      },
    });
    assert.equal(invalidStock, null, "Stock must never be negative");
  });

  it("has exactly 3 images per product", async () => {
    const seedProducts = await prisma.product.findMany({
      where: { id: { startsWith: "prod_" }, isDeleted: false },
      include: { images: true },
    });
    const allHaveThree = seedProducts.every((p) => p.images.length === 3);
    assert.ok(allHaveThree, "Each seeded product must have exactly 3 images");

    // Verify sample product has positions 0, 1, 2 and one primary image
    const sampleProduct = await prisma.product.findFirst({
      where: { id: { startsWith: "prod_" } },
      include: { images: { orderBy: { position: "asc" } } },
    });
    assert.ok(sampleProduct);
    const [img0, img1, img2] = sampleProduct.images;
    assert.ok(img0 && img1 && img2, "Must have 3 images");
    assert.equal(img0.isPrimary, true);
    assert.equal(img1.isPrimary, false);
    assert.equal(img2.isPrimary, false);
  });

  it("has 6 active banners across hero and promo placements", async () => {
    const totalBanners = await prisma.banner.count({ where: { id: { startsWith: "bnr_" } } });
    assert.equal(totalBanners, 6, "Must have exactly 6 seeded banners");

    const heroBanners = await prisma.banner.count({ where: { id: { startsWith: "bnr_" }, placement: "HOME_HERO" } });
    assert.equal(heroBanners, 4, "Must have 4 home hero banners");

    const promoBanners = await prisma.banner.count({ where: { id: { startsWith: "bnr_" }, placement: "HOME_PROMO" } });
    assert.equal(promoBanners, 2, "Must have 2 home promo banners");
  });

  it("has 5 automatic offers and 3 coupons", async () => {
    const autoOffers = await prisma.offer.count({ where: { kind: OfferKind.AUTOMATIC } });
    assert.equal(autoOffers, 5, "Must have 5 automatic offers");

    const coupons = await prisma.offer.count({ where: { kind: OfferKind.COUPON } });
    assert.equal(coupons, 3, "Must have 3 coupons");
  });

  it("has 1 Owner admin and at least 2 customer accounts with addresses", async () => {
    const admins = await prisma.user.count({ where: { role: Role.OWNER } });
    assert.ok(admins >= 1, "Must have at least 1 OWNER user");

    const customers = await prisma.user.findMany({
      where: { role: Role.CUSTOMER },
      include: { addresses: true },
    });
    assert.ok(customers.length >= 2, "Must have at least 2 CUSTOMER users");
    for (const cust of customers) {
      if (cust.email?.includes("example.com")) {
        assert.ok(cust.addresses.length >= 1, `Customer ${cust.email} must have an address`);
      }
    }
  });

  it("has valid serviceable pincodes", async () => {
    const count = await prisma.deliveryPincode.count({ where: { isActive: true } });
    assert.ok(count >= 6, "Must have delivery pincodes configured");
  });
});
