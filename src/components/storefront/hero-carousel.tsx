"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight, ArrowRight } from "lucide-react";

import { cn } from "@/lib/utils/cn";

export type HeroBannerData = {
  id: string;
  title: string;
  altText: string;
  linkUrl: string | null;
  desktopImagePublicId?: string | null;
  mobileImagePublicId?: string | null;
};

function resolveBannerImageUrl(src?: string | null): string | null {
  if (!src || typeof src !== "string") return null;
  const trimmed = src.trim();
  if (!trimmed) return null;

  // Absolute URLs
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }

  // Root-relative paths with extensions or known asset routes
  if (trimmed.startsWith("/")) {
    if (
      trimmed.startsWith("/uploads/") ||
      trimmed.startsWith("/brand/") ||
      trimmed.startsWith("/api/images/") ||
      /\.(png|jpe?g|webp|svg|gif|avif)$/i.test(trimmed)
    ) {
      return trimmed;
    }
  }

  // Missing leading slash for uploads or brand
  if (trimmed.startsWith("uploads/") || trimmed.startsWith("brand/")) {
    return `/${trimmed}`;
  }

  return null;
}

export function HeroCarousel({ banners }: { banners: HeroBannerData[] }) {
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true });
  const [selectedIndex, setSelectedIndex] = React.useState(0);
  const [isPaused, setIsPaused] = React.useState(false);

  // Auto-play 4.5s interval with pause-on-hover
  React.useEffect(() => {
    if (!emblaApi || isPaused) return;
    const interval = setInterval(() => {
      emblaApi.scrollNext();
    }, 4500);
    return () => clearInterval(interval);
  }, [emblaApi, isPaused]);

  const onSelect = React.useCallback(() => {
    if (!emblaApi) return;
    setSelectedIndex(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  React.useEffect(() => {
    if (!emblaApi) return;
    emblaApi.on("select", onSelect);
    return () => {
      emblaApi.off("select", onSelect);
    };
  }, [emblaApi, onSelect]);

  if (!banners || banners.length === 0) return null;

  return (
    <div
      className="relative group overflow-hidden bg-page py-3 md:py-5"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="container-page relative">
        <div className="overflow-hidden rounded-2xl border border-line shadow-soft" ref={emblaRef}>
          <div className="flex">
            {banners.map((banner, index) => {
              const bgGradients = [
                "from-[#FFF9EC] via-[#FFFDF7] to-[#FFF5DC] border-[#FFE59A]/60",
                "from-[#F4F9F4] via-[#FAFCFA] to-[#E8F5E9] border-emerald-200/60",
                "from-[#F4F6FB] via-[#F8F9FD] to-[#EBF0FA] border-blue-200/60",
                "from-[#FFF9EC] via-[#FFFBF2] to-[#FFECD1] border-amber-200/60",
              ];
              const gradientClass = bgGradients[index % bgGradients.length];

              return (
                <div
                  key={banner.id}
                  className="relative min-w-full flex-[0_0_100%] select-none"
                >
                  {(() => {
                    const validImageUrl = resolveBannerImageUrl(banner.desktopImagePublicId);
                    if (validImageUrl) {
                      return (
                        <Link
                          href={banner.linkUrl || "/products"}
                          className="relative block w-full aspect-[16/7] sm:aspect-[16/6] md:aspect-[16/5.2] min-h-[240px] sm:min-h-[290px] md:min-h-[360px] overflow-hidden group cursor-pointer bg-[#0A0D14]"
                        >
                          <Image
                            src={validImageUrl}
                            alt={banner.altText || banner.title}
                            fill
                            priority={index === 0}
                            className="object-cover group-hover:scale-[1.015] transition-transform duration-500"
                            sizes="(max-width: 768px) 100vw, 1280px"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-6">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-gold px-4 py-2 text-xs font-black text-[#101116] shadow-md">
                              <span>Explore Offer &amp; Details</span>
                              <ArrowRight className="size-3.5" />
                            </span>
                          </div>
                        </Link>
                      );
                    }

                    return (
                      <div
                        className={cn(
                          "relative flex min-h-[240px] flex-col justify-between overflow-hidden bg-gradient-to-r p-6 sm:min-h-[280px] md:min-h-[340px] md:p-12",
                          gradientClass,
                        )}
                      >
                        {/* Background decorative golden curves & rings from mockup */}
                        <div className="pointer-events-none absolute -right-20 -bottom-20 size-96 rounded-full border-[32px] border-amber-200/40 opacity-70" />
                        <div className="pointer-events-none absolute right-16 -top-16 size-72 rounded-full border-[20px] border-amber-100/50 opacity-80" />
                        <div className="pointer-events-none absolute right-1/3 bottom-0 size-64 rounded-full bg-gradient-to-tr from-gold/15 to-transparent blur-2xl" />
                        <div className="pointer-events-none absolute -left-12 -top-12 size-48 rounded-full bg-gold-soft/20 blur-xl" />

                        <div className="relative z-10 max-w-xl">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-soft px-3 py-1 text-[11px] font-bold text-charcoal uppercase tracking-wider shadow-xs">
                            ★ Special GM Feature
                          </span>
                          <h2 className="mt-3 text-2xl font-black tracking-tight text-charcoal sm:text-3xl md:text-4xl md:leading-tight">
                            {banner.title}
                          </h2>
                          <p className="mt-2 text-xs text-muted sm:text-sm max-w-md line-clamp-2">
                            {banner.altText}
                          </p>
                        </div>

                        <div className="relative z-10 mt-6">
                          <Link
                            href={banner.linkUrl || "/products"}
                            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-gold px-6 text-xs font-bold text-charcoal shadow-sm transition-all hover:bg-gold-dark hover:shadow-md sm:min-h-11 sm:text-sm"
                          >
                            <span>Explore Collection</span>
                            <ArrowRight className="size-4" />
                          </Link>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              );
            })}
          </div>
        </div>

        {/* Prev / Next Buttons (Circular with shadow) */}
        <button
          type="button"
          onClick={() => emblaApi?.scrollPrev()}
          className="absolute left-2 md:left-6 top-1/2 -translate-y-1/2 grid size-10 place-items-center rounded-full border border-line bg-white/95 text-charcoal shadow-md backdrop-blur-sm transition-all hover:bg-cream hover:scale-105"
          aria-label="Previous banner"
        >
          <ChevronLeft className="size-5" />
        </button>
        <button
          type="button"
          onClick={() => emblaApi?.scrollNext()}
          className="absolute right-2 md:right-6 top-1/2 -translate-y-1/2 grid size-10 place-items-center rounded-full border border-line bg-white/95 text-charcoal shadow-md backdrop-blur-sm transition-all hover:bg-cream hover:scale-105"
          aria-label="Next banner"
        >
          <ChevronRight className="size-5" />
        </button>

        {/* Indicators */}
        <div className="mt-3 flex justify-center gap-1.5">
          {banners.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => emblaApi?.scrollTo(i)}
              className={cn(
                "h-2 rounded-full transition-all duration-300",
                selectedIndex === i ? "w-6 bg-gold" : "w-2 bg-charcoal/20 hover:bg-charcoal/40",
              )}
              aria-label={`Go to slide ${i + 1}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
