import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { getCategoryTree } from "@/lib/catalog/queries";
import { StorefrontHeader } from "@/components/layout/storefront-header";
import { StorefrontFooter } from "@/components/layout/storefront-footer";
import { CategoryBar } from "@/components/layout/category-bar";
import { OffersClientView } from "@/components/offers/offers-client-view";
import { imageUrl } from "@/lib/catalog/media";

export const metadata: Metadata = {
  title: "Special Offers & Combo Bundles | GM Garments",
  description: "Explore exclusive discounts, combo savings packs, and coupon codes on Tirupur surplus export garments.",
};

export const dynamic = "force-dynamic";

export default async function OffersPage() {
  const [categoryTree, offers, combos, coupons] = await Promise.all([
    getCategoryTree(),
    prisma.offer.findMany({
      where: { isActive: true },
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
    }),
    prisma.comboOffer.findMany({
      where: { isActive: true },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                slug: true,
                minPricePaise: true,
                maxMrpPaise: true,
                images: { take: 1, select: { publicId: true, altText: true } },
              },
            },
            variant: {
              select: {
                id: true,
                sku: true,
                size: true,
                colorName: true,
                pricePaise: true,
              },
            },
          },
        },
      },
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
    }),
    prisma.coupon.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const serializedOffers = offers.map((o) => ({
    id: o.id,
    title: o.title,
    slug: o.slug,
    description: o.description,
    type: o.type,
    valuePercent: o.valuePercent,
    valuePaise: o.valuePaise,
    maxDiscountPaise: o.maxDiscountPaise,
    minCartPaise: o.minCartPaise,
    startsAt: o.startsAt.toISOString(),
    endsAt: o.endsAt ? o.endsAt.toISOString() : null,
  }));

  const serializedCombos = combos.map((c) => ({
    id: c.id,
    title: c.title,
    slug: c.slug,
    description: c.description,
    comboPricePaise: c.comboPricePaise,
    discountPercent: c.discountPercent,
    items: c.items.map((it) => ({
      id: it.id,
      productId: it.productId,
      variantId: it.variantId || (it.variant ? it.variant.id : it.productId),
      quantity: it.quantity,
      productName: it.product.name,
      productSlug: it.product.slug,
      variantLabel: it.variant ? `${it.variant.size || "M"} • ${it.variant.colorName || "Pure"}` : "Standard",
      pricePaise: it.variant ? it.variant.pricePaise : it.product.minPricePaise,
      mrpPaise: it.product.maxMrpPaise,
      imageUrl: imageUrl(it.product.images[0]?.publicId, 240),
      sku: it.variant?.sku || `SKU-${it.productId.slice(0, 8)}`,
    })),
  }));

  const serializedCoupons = coupons.map((c) => ({
    id: c.id,
    code: c.code,
    description: c.description,
    discountType: c.discountType,
    valuePercent: c.valuePercent,
    valuePaise: c.valuePaise,
    minCartPaise: c.minCartPaise,
    maxDiscountPaise: c.maxDiscountPaise,
    endsAt: c.endsAt ? c.endsAt.toISOString() : null,
  }));

  return (
    <div className="min-h-screen bg-page flex flex-col">
      <StorefrontHeader />
      <CategoryBar categories={categoryTree} />

      <main className="flex-1 pb-24 md:pb-16 w-full max-w-full overflow-x-hidden">
        <OffersClientView
          offers={serializedOffers}
          combos={serializedCombos}
          coupons={serializedCoupons}
        />
      </main>

      <StorefrontFooter />
    </div>
  );
}

