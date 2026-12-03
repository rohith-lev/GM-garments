import Link from "next/link";
import { ShieldCheck, Receipt, Sparkles, ArrowRight } from "lucide-react";

import { prisma } from "@/lib/db";
import { getCategoryTree, listStorefrontProducts } from "@/lib/catalog/queries";
import { productListQuerySchema } from "@/lib/validation/catalog";
import { type ProductCardDto } from "@/lib/catalog/serializers";
import { StorefrontHeader } from "@/components/layout/storefront-header";
import { StorefrontFooter } from "@/components/layout/storefront-footer";
import { CategoryBar } from "@/components/layout/category-bar";
import { CategoryCircles } from "@/components/storefront/category-circles";
import { HeroCarousel } from "@/components/storefront/hero-carousel";
import { DealsStrip } from "@/components/storefront/deals-strip";
import { categoryCirclesService } from "@/lib/catalog/category-circles-service";
import { ProductCard, ProductRow, type ProductCardData } from "@/components/ui/product-card";
import { HomeCombosStrip } from "@/components/storefront/home-combos-strip";
import { imageUrl } from "@/lib/catalog/media";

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
  // 1. Fetch active banners from real DB
  const banners = await prisma.banner.findMany({
    where: { isActive: true },
    orderBy: { position: "asc" },
  });

  // 1b. Fetch live category circles from DB (with fallback to default Flipkart-style list)
  const categoryCircles = await categoryCirclesService.findMany({ isActive: true });

  // 2. Fetch category tree from real DB
  const categoryTree = await getCategoryTree();

  // 3. Fetch real product groups and live combo bundles from real DB
  const [
    trendingRes,
    activewearRes,
    menRes,
    womenRes,
    footwearRes,
    bagsRes,
    rawCombos,
  ] = await Promise.all([
    listStorefrontProducts(productListQuerySchema.parse({ sort: "popular", perPage: "10" })),
    listStorefrontProducts(productListQuerySchema.parse({ category: "activewear-fitness", perPage: "6" })),
    listStorefrontProducts(productListQuerySchema.parse({ category: "men", perPage: "6" })),
    listStorefrontProducts(productListQuerySchema.parse({ category: "women", perPage: "6" })),
    listStorefrontProducts(productListQuerySchema.parse({ category: "footwear", perPage: "6" })),
    listStorefrontProducts(productListQuerySchema.parse({ category: "bags-luggage", perPage: "6" })),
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
              select: { id: true, size: true, colorName: true, sku: true, pricePaise: true },
            },
          },
        },
      },
      take: 4,
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
    }),
  ]);

  const trendingCards = trendingRes.items.map(mapDtoToCardData);
  const activewearCards = activewearRes.items.map(mapDtoToCardData);
  const menCards = menRes.items.map(mapDtoToCardData);
  const womenCards = womenRes.items.map(mapDtoToCardData);
  const footwearCards = footwearRes.items.map(mapDtoToCardData);
  const bagsCards = bagsRes.items.map(mapDtoToCardData);

  const homeCombos = rawCombos.map((c) => ({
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
      variantLabel: it.variant ? `${it.variant.size || "M"} • ${it.variant.colorName || "Pure"}` : "Standard",
      pricePaise: it.variant ? it.variant.pricePaise : it.product.minPricePaise,
      mrpPaise: it.product.maxMrpPaise,
      imageUrl: imageUrl(it.product.images[0]?.publicId, 240),
      sku: it.variant?.sku || `SKU-${it.productId.slice(0, 8)}`,
    })),
  }));

  return (
    <div className="min-h-screen bg-page flex flex-col w-full max-w-full overflow-x-hidden">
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
                <p className="font-bold text-charcoal">GST-Inclusive Invoices</p>
                <p className="text-[11px] text-muted">Transparent pricing guaranteed</p>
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
