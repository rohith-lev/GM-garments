"use client";

import * as React from "react";
import Link from "next/link";
import { Timer, ArrowRight } from "lucide-react";

import { ProductCard, type ProductCardData } from "@/components/ui/product-card";
import { useCart } from "@/components/cart/cart-context";

export function DealsStrip({ products }: { products: ProductCardData[] }) {
  const { addItem } = useCart();
  const [timeLeft, setTimeLeft] = React.useState({ hours: 7, minutes: 42, seconds: 18 });

  // Countdown timer effect
  React.useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev.seconds > 0) return { ...prev, seconds: prev.seconds - 1 };
        if (prev.minutes > 0) return { ...prev, minutes: 59, seconds: 59 };
        if (prev.hours > 0) return { hours: prev.hours - 1, minutes: 59, seconds: 59 };
        return { hours: 12, minutes: 0, seconds: 0 };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const pad = (n: number) => String(n).padStart(2, "0");

  if (!products || products.length === 0) return null;

  return (
    <section className="bg-surface py-6 border-b border-line">
      <div className="container-page">
        {/* Strip Header */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-4">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-black text-ink md:text-xl tracking-tight">
              Deals of the Day
            </h2>
            <div className="flex items-center gap-1.5 rounded-full border border-line bg-page px-3 py-1 text-xs font-bold text-muted">
              <Timer className="size-3.5 text-danger animate-pulse" />
              <span className="font-mono text-ink">
                {pad(timeLeft.hours)}h : {pad(timeLeft.minutes)}m : {pad(timeLeft.seconds)}s
              </span>
            </div>
          </div>

          <Link
            href="/products?discount=20"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-gold-dark hover:underline"
          >
            <span>VIEW ALL DEALS</span>
            <ArrowRight className="size-3.5" />
          </Link>
        </div>

        {/* Product Carousel Grid */}
        <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:mx-0 md:grid md:grid-cols-4 lg:grid-cols-5 md:overflow-visible md:px-0">
          {products.slice(0, 5).map((prod) => (
            <div key={prod.id} className="min-w-[200px] flex-[0_0_200px] sm:min-w-[220px] md:min-w-0 md:flex-auto">
              <ProductCard
                product={prod}
                wishlistAction={
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      addItem({
                        id: prod.id,
                        productId: prod.id,
                        name: prod.name,
                        brandName: prod.brandName ?? null,
                        sku: `GM-PROD-${prod.id.slice(-4)}`,
                        size: "Standard",
                        colorName: "Featured",
                        pricePaise: prod.sellingPaise,
                        mrpPaise: prod.mrpPaise,
                        imageUrl: prod.imageUrl,
                        maxStock: 50,
                      });
                    }}
                    className="grid size-8 place-items-center rounded-full bg-surface text-ink shadow-sm hover:bg-primary transition-colors text-xs font-bold"
                    title="Quick Add to Bag"
                  >
                    +
                  </button>
                }
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

