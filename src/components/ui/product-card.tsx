import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { Heart } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Price, RatingPill } from "@/components/ui/price";
import { cn } from "@/lib/utils/cn";

export type ProductCardData = {
  id: string;
  href: string;
  name: string;
  brandName?: string | null;
  imageUrl: string;
  secondImageUrl?: string | null;
  sellingPaise: number;
  mrpPaise: number;
  ratingAvg?: number;
  ratingCount?: number;
  outOfStock?: boolean;
  tag?: string;
  offerLabel?: string;
};

export function ProductCard({
  product,
  priority = false,
  wishlistAction,
  className,
}: {
  product: ProductCardData;
  priority?: boolean;
  wishlistAction?: React.ReactNode;
  className?: string;
}) {
  return (
    <article
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-soft transition-all duration-200 hover:border-lime hover:shadow-card",
        className,
      )}
    >
      <Link href={product.href} className="flex h-full flex-col focus-visible:outline-offset-[-2px]">
        <div className="relative aspect-square w-full shrink-0 overflow-hidden bg-surface">
          <Image
            src={product.imageUrl}
            alt={product.name}
            fill
            priority={priority}
            sizes="(max-width: 767px) 50vw, (max-width: 1279px) 25vw, 20vw"
            className={cn(
              "object-contain p-2 transition-opacity duration-200",
              product.secondImageUrl && "group-hover:opacity-0",
              product.outOfStock && "opacity-45",
            )}
          />
          {product.secondImageUrl ? (
            <Image
              src={product.secondImageUrl}
              alt=""
              fill
              sizes="(max-width: 767px) 50vw, (max-width: 1279px) 25vw, 20vw"
              aria-hidden="true"
              className="object-contain p-2 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
            />
          ) : null}

          <div className="absolute left-2 top-2 flex max-w-[calc(100%-64px)] flex-wrap gap-1">
            {product.offerLabel ? <Badge variant="offer">{product.offerLabel}</Badge> : null}
            {product.outOfStock ? (
              <Badge variant="out-of-stock">Out of stock</Badge>
            ) : product.tag ? (
              <Badge variant="gold">{product.tag}</Badge>
            ) : null}
          </div>
        </div>

        <div className="flex flex-1 flex-col p-3">
          <p className="min-h-4 truncate text-xs font-bold uppercase tracking-wide text-muted">
            {product.brandName || "\u00A0"}
          </p>
          <h3 className="mt-0.5 line-clamp-2 min-h-10 text-sm leading-5 text-ink">
            {product.name}
          </h3>

          <div className="mt-1.5 min-h-6">
            {product.ratingAvg && product.ratingAvg > 0 ? (
              <RatingPill rating={product.ratingAvg} count={product.ratingCount} />
            ) : null}
          </div>

          <Price
            sellingPaise={product.sellingPaise}
            mrpPaise={product.mrpPaise}
            size="md"
            className="mt-auto pt-1.5"
          />
        </div>
      </Link>

      <div className="absolute right-2 top-2 z-10">
        {wishlistAction ? (
          wishlistAction
        ) : (
          <button
            type="button"
            className="grid size-8 place-items-center rounded-full border border-line bg-white/90 text-charcoal shadow-xs backdrop-blur-sm transition-transform hover:scale-110 hover:text-danger hover:border-danger/30"
            aria-label={`Save ${product.name} to wishlist`}
          >
            <Heart className="size-4" />
          </button>
        )}
      </div>
    </article>
  );
}

export function ProductRow({
  title,
  href,
  children,
  className,
}: {
  title: string;
  href?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("py-6 w-full max-w-full overflow-hidden", className)}>
      <div className="container-page">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-xl font-black text-charcoal md:text-2xl tracking-tight">{title}</h2>
          {href ? (
            <Link
              href={href}
              className="inline-flex items-center gap-1 text-xs font-bold text-gold-dark hover:text-gold transition-colors"
            >
              <span>View all</span>
              <span>&rarr;</span>
            </Link>
          ) : null}
        </div>
        <div className="-mx-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-3 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 lg:grid-cols-5">
          {children}
        </div>
      </div>
    </section>
  );
}
