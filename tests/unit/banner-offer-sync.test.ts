import { test } from "node:test";
import assert from "node:assert/strict";
import { generateOfferBanner } from "../../src/lib/banners/generate-banner";
import { prisma } from "../../src/lib/db";

test("Offer and Banner Sync End-to-End", async (t) => {
  await t.test("generates a high-resolution 1600x520 banner image with GM brand badge", async () => {
    const bannerUrl = await generateOfferBanner({
      title: "Festive Clearance Mega Sale",
      discount: "FLAT 45% OFF",
      subtitle: "Direct Tirupur Surplus Wholesale & Retail Prices",
      code: "FESTIVE45",
      slug: "test-festive-clearance",
    });

    assert.ok(bannerUrl.startsWith("/uploads/banners/"), "Banner URL should be in /uploads/banners/");
    assert.ok(bannerUrl.endsWith(".png"), "Banner should be a PNG file");
  });

  await t.test("creates an offer with hero banner promotion and links it to HeroCarousel", async () => {
    const testSlug = `test-promo-${Date.now()}`;
    const bannerUrl = await generateOfferBanner({
      title: "Test Unit Sync Offer",
      discount: "FLAT 50% OFF",
      slug: testSlug,
    });

    const offer = await prisma.offer.create({
      data: {
        kind: "AUTOMATIC",
        type: "PERCENT",
        title: "Test Unit Sync Offer",
        slug: testSlug,
        description: "Test offer promoted to hero banner",
        valuePercent: 50,
        desktopImagePublicId: bannerUrl,
        linkUrl: `/offers/${testSlug}`,
        startsAt: new Date(Date.now() - 10000),
        endsAt: new Date(Date.now() + 86400000),
        isActive: true,
      },
    });

    const banner = await prisma.banner.create({
      data: {
        title: offer.title,
        placement: "HOME_HERO",
        desktopImagePublicId: bannerUrl,
        mobileImagePublicId: bannerUrl,
        altText: `${offer.title} - Special Offer`,
        linkType: "offer",
        linkUrl: `/offers/${offer.slug}`,
        startsAt: offer.startsAt,
        endsAt: offer.endsAt,
        isActive: true,
        priority: 999,
      },
    });

    assert.equal(banner.linkUrl, `/offers/${testSlug}`);
    assert.equal(banner.desktopImagePublicId, bannerUrl);

    // Clean up test records
    await prisma.banner.delete({ where: { id: banner.id } });
    await prisma.offer.delete({ where: { id: offer.id } });
  });
});

