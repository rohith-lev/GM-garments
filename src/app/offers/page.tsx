import type { Metadata } from "next";
import { StorefrontHeader } from "@/components/layout/storefront-header";
import { StorefrontFooter } from "@/components/layout/storefront-footer";
import { CategoryBar } from "@/components/layout/category-bar";
import { OffersClientView } from "@/components/offers/offers-client-view";
import { getCachedOffersData } from "@/lib/catalog/storefront-cache";
import { getOfferKeywords } from "@/lib/seo/keywords";

export const metadata: Metadata = {
  title: "Special Offers & Combo Bundles",
  description: "Explore exclusive discounts, combo savings packs, and coupon codes on Tirupur surplus export garments.",
  keywords: getOfferKeywords(),
  alternates: { canonical: "/offers" },
  openGraph: {
    title: "Special Offers & Combo Bundles | GM Garments",
    description: "Explore exclusive discounts, combo savings packs, and coupon codes on Tirupur surplus export garments.",
    url: "/offers",
    type: "website",
  },
};

export const dynamic = "force-dynamic";

export default async function OffersPage() {
  const { categoryTree, offers: serializedOffers, serializedCombos, coupons: serializedCoupons } =
    await getCachedOffersData();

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

