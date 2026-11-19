import Link from "next/link";
import { ShieldCheck, Truck, RotateCcw, Receipt, Sparkles, ArrowRight } from "lucide-react";

import { prisma } from "@/lib/db";
import { getCategoryTree, listStorefrontProducts } from "@/lib/catalog/queries";
import { productListQuerySchema } from "@/lib/validation/catalog";
import { type ProductCardDto } from "@/lib/catalog/serializers";
import { StorefrontHeader } from "@/components/layout/storefront-header";
import { CategoryBar } from "@/components/layout/category-bar";
import { HeroCarousel } from "@/components/storefront/hero-carousel";
import { DealsStrip } from "@/components/storefront/deals-strip";
import { ProductCard, ProductRow, type ProductCardData } from "@/components/ui/product-card";
import { CartSheet } from "@/components/cart/cart-sheet";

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

  // 2. Fetch category tree from real DB
  const categoryTree = await getCategoryTree();

  // 3. Fetch real product groups from real DB
  const [trendingRes, activewearRes, menRes, womenRes, footwearRes, bagsRes] = await Promise.all([
    listStorefrontProducts(productListQuerySchema.parse({ sort: "popular", perPage: "10" })),
    listStorefrontProducts(productListQuerySchema.parse({ category: "activewear-fitness", perPage: "6" })),
    listStorefrontProducts(productListQuerySchema.parse({ category: "men", perPage: "6" })),
    listStorefrontProducts(productListQuerySchema.parse({ category: "women", perPage: "6" })),
    listStorefrontProducts(productListQuerySchema.parse({ category: "footwear", perPage: "6" })),
    listStorefrontProducts(productListQuerySchema.parse({ category: "bags-luggage", perPage: "6" })),
  ]);

  const trendingCards = trendingRes.items.map(mapDtoToCardData);
  const activewearCards = activewearRes.items.map(mapDtoToCardData);
  const menCards = menRes.items.map(mapDtoToCardData);
  const womenCards = womenRes.items.map(mapDtoToCardData);
  const footwearCards = footwearRes.items.map(mapDtoToCardData);
  const bagsCards = bagsRes.items.map(mapDtoToCardData);

  return (
    <div className="min-h-screen bg-page flex flex-col">
      {/* 1. Flipkart Solid Black Header */}
      <StorefrontHeader />

      {/* 2. Horizontal Category Mega-Menu Strip */}
      <CategoryBar categories={categoryTree} />

      {/* 3. Slide-over Cart Drawer */}
      <CartSheet />

      <main id="main-content" className="flex-1 pb-16">
        {/* 4. Hero Banner Carousel with 6 live DB banners */}
        <HeroCarousel banners={banners} />

        {/* 5. Trust / Benefit Bar */}
        <section className="border-b border-line bg-surface py-3">
          <div className="container-page grid grid-cols-2 gap-3 sm:grid-cols-4 md:gap-6 text-xs text-muted">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="size-5 text-gold shrink-0" />
              <div>
                <p className="font-bold text-ink">100% Genuine</p>
                <p className="text-[11px]">Direct certified inventory</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <Truck className="size-5 text-gold shrink-0" />
              <div>
                <p className="font-bold text-ink">Free Express Delivery</p>
                <p className="text-[11px]">On orders above ₹999</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <RotateCcw className="size-5 text-gold shrink-0" />
              <div>
                <p className="font-bold text-ink">7-Day Easy Returns</p>
                <p className="text-[11px]">Hassle-free online pickup</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <Receipt className="size-5 text-gold shrink-0" />
              <div>
                <p className="font-bold text-ink">GST-Inclusive Invoices</p>
                <p className="text-[11px]">Transparent pricing guaranteed</p>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Deals of the Day (Live Countdown Timer + Discount Cards) */}
        <DealsStrip products={trendingCards} />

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

        {/* 8. Promotional Offer Callout Card */}
        <section className="container-page py-6">
          <div className="flex flex-col md:flex-row items-center justify-between rounded-card border border-gold/40 bg-gradient-to-r from-neutral-900 to-black p-6 md:p-8 text-white shadow-md gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/60 bg-gold/10 px-3 py-1 text-xs font-bold text-gold uppercase tracking-wider">
                <Sparkles className="size-3 text-primary" />
                Featured Offer
              </span>
              <h3 className="mt-2 text-xl font-bold sm:text-2xl">
                Flat 20% Off on Festive Wear & Signature Collections
              </h3>
              <p className="mt-1 text-xs text-white/70 sm:text-sm">
                Use code <strong className="text-primary font-bold">FESTIVE20</strong> at checkout for orders above ₹1,999.
              </p>
            </div>
            <Link
              href="/products?discount=20"
              className="shrink-0 inline-flex min-h-11 items-center justify-center gap-2 rounded-control bg-primary px-6 text-xs font-bold text-ink hover:bg-primary/90 transition-transform hover:scale-105"
            >
              <span>SHOP FESTIVE DEALS</span>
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

      {/* 13. Flipkart Marketplace Footer */}
      <footer className="border-t border-line bg-ink text-white/70 text-xs">
        <div className="container-page py-10 grid grid-cols-2 gap-8 md:grid-cols-4">
          <div>
            <p className="font-bold uppercase tracking-wider text-white text-xs mb-3">About</p>
            <ul className="space-y-2">
              <li><Link href="/about" className="hover:text-white">About GM Garments</Link></li>
              <li><Link href="/contact" className="hover:text-white">Contact Us</Link></li>
              <li><Link href="/careers" className="hover:text-white">Careers</Link></li>
              <li><Link href="/press" className="hover:text-white">Press & Media</Link></li>
            </ul>
          </div>

          <div>
            <p className="font-bold uppercase tracking-wider text-white text-xs mb-3">Categories</p>
            <ul className="space-y-2">
              <li><Link href="/products?category=men" className="hover:text-white">Men&apos;s Clothing</Link></li>
              <li><Link href="/products?category=women" className="hover:text-white">Women&apos;s Wear</Link></li>
              <li><Link href="/products?category=activewear-fitness" className="hover:text-white">Activewear & Yoga</Link></li>
              <li><Link href="/products?category=footwear" className="hover:text-white">Footwear</Link></li>
              <li><Link href="/products?category=bags-luggage" className="hover:text-white">Bags & Backpacks</Link></li>
            </ul>
          </div>

          <div>
            <p className="font-bold uppercase tracking-wider text-white text-xs mb-3">Customer Care</p>
            <ul className="space-y-2">
              <li><Link href="/account" className="hover:text-white">Your Account</Link></li>
              <li><Link href="/account" className="hover:text-white">Track Orders</Link></li>
              <li><Link href="/shipping-returns" className="hover:text-white">Shipping & Returns</Link></li>
              <li><Link href="/faq" className="hover:text-white">Help & FAQs</Link></li>
            </ul>
          </div>

          <div>
            <p className="font-bold uppercase tracking-wider text-white text-xs mb-3">Secure Commerce</p>
            <p className="text-[11px] leading-5 text-white/60 mb-3">
              100% Online Payments only via Razorpay. Encrypted transactions, GST-compliant invoicing and safe deliveries.
            </p>
            <div className="flex items-center gap-2">
              <span className="rounded-control border border-white/20 bg-white/5 px-2 py-1 text-[10px] font-bold text-white">UPI</span>
              <span className="rounded-control border border-white/20 bg-white/5 px-2 py-1 text-[10px] font-bold text-white">RuPay</span>
              <span className="rounded-control border border-white/20 bg-white/5 px-2 py-1 text-[10px] font-bold text-white">VISA</span>
              <span className="rounded-control border border-white/20 bg-white/5 px-2 py-1 text-[10px] font-bold text-white">Mastercard</span>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10 py-4 container-page flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-[11px] text-white/50">
          <p>&copy; {new Date().getFullYear()} GM Garments Pvt Ltd. All rights reserved.</p>
          <p>Built with Next.js & PostgreSQL &bull; Production E-Commerce Engine</p>
        </div>
      </footer>
    </div>
  );
}
