import type { Metadata } from "next";
import { requireAdminPage } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { OffersClientManager } from "@/components/admin/offers-client-manager";

export const metadata: Metadata = {
  title: "Offers, Combos & Coupons Management",
};

export const dynamic = "force-dynamic";

export default async function AdminOffersPage() {
  await requireAdminPage("offers.view");
  const [offers, combos, coupons, categories, brands, sampleProducts] = await Promise.all([
    prisma.offer.findMany({
      include: {
        categories: { select: { categoryId: true } },
        brands: { select: { brandId: true } },
        products: { select: { productId: true } },
      },
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
    }),
    prisma.comboOffer.findMany({
      include: {
        items: {
          include: {
            product: { select: { id: true, name: true, slug: true, minPricePaise: true } },
            variant: { select: { id: true, size: true, colorName: true, pricePaise: true } },
          },
        },
      },
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
    }),
    prisma.coupon.findMany({
      orderBy: { createdAt: "desc" },
    }),
    prisma.category.findMany({
      where: { isDeleted: false },
      select: { id: true, name: true, slug: true },
      orderBy: { name: "asc" },
    }),
    prisma.brand.findMany({
      select: { id: true, name: true, slug: true },
      orderBy: { name: "asc" },
    }),
    prisma.product.findMany({
      where: { isDeleted: false },
      select: {
        id: true,
        name: true,
        slug: true,
        minPricePaise: true,
        maxPricePaise: true,
        variants: {
          select: { id: true, size: true, colorName: true, sku: true, pricePaise: true },
        },
      },
      take: 60,
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const heroBanners = await prisma.banner.findMany({
    where: { placement: "HOME_HERO", linkUrl: { startsWith: "/offers/" } },
    select: { id: true, isActive: true, desktopImagePublicId: true, linkUrl: true },
  });
  const bannerByLink = new Map(heroBanners.map((b) => [b.linkUrl, b]));

  const serializedOffers = offers.map((o) => {
    const b = bannerByLink.get(`/offers/${o.slug}`);
    return {
      ...o,
      startsAt: o.startsAt.toISOString(),
      endsAt: o.endsAt ? o.endsAt.toISOString() : null,
      categoryIds: o.categories.map((c) => c.categoryId),
      brandIds: o.brands.map((b2) => b2.brandId),
      productIds: o.products.map((p) => p.productId),
      promotedBanner: b
        ? { id: b.id, isActive: b.isActive, imageUrl: b.desktopImagePublicId }
        : null,
    };
  });

  const serializedCombos = combos.map((c) => {
    const b = bannerByLink.get(`/offers/${c.slug}`);
    return {
      ...c,
      startsAt: c.startsAt.toISOString(),
      endsAt: c.endsAt ? c.endsAt.toISOString() : null,
      items: c.items.map((item) => ({
        id: item.id,
        productId: item.productId,
        variantId: item.variantId,
        quantity: item.quantity,
        productName: item.product.name,
        variantLabel: item.variant
          ? `${item.variant.size || "Std"} - ${item.variant.colorName || "Default"}`
          : "Any Variant",
        pricePaise: item.variant ? item.variant.pricePaise : item.product.minPricePaise,
      })),
      promotedBanner: b
        ? { id: b.id, isActive: b.isActive, imageUrl: b.desktopImagePublicId }
        : null,
    };
  });

  const serializedCoupons = coupons.map((c) => ({
    ...c,
    startsAt: c.startsAt.toISOString(),
    endsAt: c.endsAt ? c.endsAt.toISOString() : null,
  }));

  return (
    <div className="mx-auto max-w-6xl">
      <OffersClientManager
        initialOffers={serializedOffers}
        initialCombos={serializedCombos}
        initialCoupons={serializedCoupons}
        categories={categories}
        brands={brands}
        products={sampleProducts}
      />
    </div>
  );
}
