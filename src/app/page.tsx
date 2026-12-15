import Link from "next/link";
import { ShieldCheck, Receipt, Sparkles, ArrowRight } from "lucide-react";

import { type ProductCardDto } from "@/lib/catalog/serializers";
import { StorefrontHeader } from "@/components/layout/storefront-header";
import { StorefrontFooter } from "@/components/layout/storefront-footer";
import { CategoryBar } from "@/components/layout/category-bar";
import { CategoryCircles } from "@/components/storefront/category-circles";
import { HeroCarousel } from "@/components/storefront/hero-carousel";
import { DealsStrip } from "@/components/storefront/deals-strip";
import { ProductCard, ProductRow, type ProductCardData } from "@/components/ui/product-card";
import { HomeCombosStrip } from "@/components/storefront/home-combos-strip";
import { getCachedHomeData } from "@/lib/catalog/storefront-cache";
import { appUrl } from "@/lib/env";
import { STORE_POLICY_INFO } from "@/lib/config/policies";
import { serializeJsonLd } from "@/lib/seo/json-ld";

export const dynamic = "force-dynamic";

function mapDtoToCardData(dto: ProductCardDto): ProductCardData {
  return {
    id: dto.id,
    href: `/products/${dto.slug}`,
    name: dto.name,
    brandName: dto.brandName,
    imageUrl: dto.imageUrl,
    secondImageUrl: dto.secondImageUrl,
    sellingPaise: dto.minPricePaise,
    mrpPaise: dto.maxMrpPaise,
    ratingAvg: dto.ratingAvg,
    ratingCount: dto.ratingCount,
    outOfStock: !dto.inStock,
    offerLabel: dto.discountPercent > 0 ? `${dto.discountPercent}% OFF` : undefined,
  };
}

export default async function HomePage() {
  const {
    banners,
    categoryCircles,
    categoryTree,
    trendingItems,
    activewearItems,
    menItems,
    womenItems,
    footwearItems,
    bagsItems,
    homeCombos,
  } = await getCachedHomeData();

  const trendingCards = trendingItems.map(mapDtoToCardData);
  const activewearCards = activewearItems.map(mapDtoToCardData);
  const menCards = menItems.map(mapDtoToCardData);
  const womenCards = womenItems.map(mapDtoToCardData);
  const footwearCards = footwearItems.map(mapDtoToCardData);
  const bagsCards = bagsItems.map(mapDtoToCardData);

  const orgJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ClothingStore",
        name: STORE_POLICY_INFO.legalName,
        url: appUrl.origin,
        logo: `${appUrl.origin}/brand/gm-official-lockup.png`,
        telephone: STORE_POLICY_INFO.phone,
        email: STORE_POLICY_INFO.email,
        address: {
          "@type": "PostalAddress",
          streetAddress: STORE_POLICY_INFO.address,
          addressLocality: "Tirupur",
          addressRegion: "Tamil Nadu",
          postalCode: "641604",
          addressCountry: "IN",
        },
        areaServed: [
          "Tirupur",
          "Coimbatore",
          "Erode",
          "Salem",
          "Madurai",
          "Trichy",
          "Chennai",
          "Tamil Nadu",
          "India",
        ],
      },
      {
        "@type": "WebSite",
        name: "GM Garments",
        url: appUrl.origin,
        potentialAction: {
          "@type": "SearchAction",
          target: `${appUrl.origin}/products?q={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };

  return (
    <div className="min-h-screen bg-page flex flex-col w-full max-w-full overflow-x-hidden">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(orgJsonLd) }}
      />
      {/* 1. Flipkart Solid Black Header */}
      <StorefrontHeader />

      {/* 2. Horizontal Category Mega-Menu Strip */}
      <CategoryBar categories={categoryTree} />

      <main id="main-content" className="flex-1 pb-24 md:pb-16 w-full max-w-full overflow-x-hidden">
        {/* Flipkart-Style Category Circles Strip in Hero Section */}
        <section className="container-page pt-3 md:pt-4">
          <CategoryCircles items={categoryCircles.length > 0 ? (categoryCircles as any) : undefined} />
        </section>

        {/* 4. Hero Banner Carousel with 6 live DB banners */}
        <HeroCarousel banners={banners} />

        {/* 5. Trust / Benefit Bar (Floating Pill Card) */}
        <section className="container-page py-4">
          <div className="rounded-2xl border border-line bg-white/90 p-4 shadow-soft backdrop-blur-sm grid grid-cols-1 sm:grid-cols-2 gap-4 md:gap-6 text-xs text-muted">
            <div className="flex items-center gap-3">
              <div className="grid size-9 shrink-0 place-items-center rounded-full bg-gold-soft text-charcoal">
                <ShieldCheck className="size-4.5 text-gold-dark" />
              </div>
              <div>
                <p className="font-bold text-charcoal">100% Genuine</p>
                <p className="text-[11px] text-muted">Direct certified inventory</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="grid size-9 shrink-0 place-items-center rounded-full bg-gold-soft text-charcoal">
                <Receipt className="size-4.5 text-gold-dark" />
              </div>
              <div>
                <p className="font-bold text-charcoal">GST-Compliant Invoices</p>
                <p className="text-[11px] text-muted">Transparent tax breakdown at checkout</p>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Deals of the Day (Live Countdown Timer + Discount Cards) */}
        <DealsStrip products={trendingCards} />

        {/* 6B. Super Saver Combo Bundles (Live from DB) */}
        <HomeCombosStrip combos={homeCombos} />

        {/* 7. Activewear & ZenFlex Yoga Row */}
        <ProductRow
          title="Best in Activewear & ZenFlex Yoga"
          href="/products?category=activewear-fitness"
          className="border-b border-line mt-3"
        >
          {activewearCards.map((card) => (
            <div key={card.id} className="min-w-[200px] flex-[0_0_200px] sm:min-w-[220px] md:min-w-0 md:flex-auto">
              <ProductCard product={card} />
            </div>
          ))}
        </ProductRow>

        {/* 8. Promotional Offer Callout Card (Premium Cream & Gold) */}
        <section className="container-page py-6">
          <div className="flex flex-col md:flex-row items-center justify-between rounded-2xl border border-lime-soft bg-gradient-to-r from-lime-light via-white to-lime-soft/40 p-6 md:p-8 text-charcoal shadow-soft gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-soft px-3 py-1 text-xs font-bold text-charcoal uppercase tracking-wider">
                <Sparkles className="size-3 text-gold-dark" />
                Featured Offer
              </span>
              <h3 className="mt-2 text-xl font-black sm:text-2xl text-charcoal">
                Flat 20% Off on Festive Wear &amp; Surplus Collections
              </h3>
              <p className="mt-1 text-xs text-muted sm:text-sm">
                Use coupon code <strong className="text-charcoal font-black">FESTIVE20</strong> at checkout for orders above ₹1,999.
              </p>
            </div>
            <Link
              href="/offers"
              className="shrink-0 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-gold px-6 text-xs font-bold text-charcoal hover:bg-gold-dark transition-transform hover:scale-105 shadow-sm"
            >
              <span>EXPLORE ALL OFFERS &amp; COMBOS</span>
              <ArrowRight className="size-4" />
            </Link>
          </div>
        </section>

        {/* 9. Men's Signature Fashion Row */}
        <ProductRow
          title="Men's Wardrobe Essentials"
          href="/products?category=men"
          className="border-b border-line"
        >
          {menCards.map((card) => (
            <div key={card.id} className="min-w-[200px] flex-[0_0_200px] sm:min-w-[220px] md:min-w-0 md:flex-auto">
              <ProductCard product={card} />
            </div>
          ))}
        </ProductRow>

        {/* 10. Women's Fashion & Dresses Row */}
        <ProductRow
          title="Women's Western & Ethnic Picks"
          href="/products?category=women"
          className="border-b border-line mt-3"
        >
          {womenCards.map((card) => (
            <div key={card.id} className="min-w-[200px] flex-[0_0_200px] sm:min-w-[220px] md:min-w-0 md:flex-auto">
              <ProductCard product={card} />
            </div>
          ))}
        </ProductRow>

        {/* 11. StridePro Footwear Row */}
        <ProductRow
          title="Footwear & Performance Running Shoes"
          href="/products?category=footwear"
          className="border-b border-line mt-3"
        >
          {footwearCards.map((card) => (
            <div key={card.id} className="min-w-[200px] flex-[0_0_200px] sm:min-w-[220px] md:min-w-0 md:flex-auto">
              <ProductCard product={card} />
            </div>
          ))}
        </ProductRow>

        {/* 12. TrailCraft Bags & Travel Row */}
        <ProductRow
          title="Bags, Duffels & Daily Backpacks"
          href="/products?category=bags-luggage"
          className="border-b border-line mt-3"
        >
          {bagsCards.map((card) => (
            <div key={card.id} className="min-w-[200px] flex-[0_0_200px] sm:min-w-[220px] md:min-w-0 md:flex-auto">
              <ProductCard product={card} />
            </div>
          ))}
        </ProductRow>
      </main>

      <StorefrontFooter />
    </div>
  );
}
