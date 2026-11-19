"use client";

import * as React from "react";
import Link from "next/link";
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

export function HeroCarousel({ banners }: { banners: HeroBannerData[] }) {
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true });
  const [selectedIndex, setSelectedIndex] = React.useState(0);

  // Auto-play interval
  React.useEffect(() => {
    if (!emblaApi) return;
    const interval = setInterval(() => {
      emblaApi.scrollNext();
    }, 5000);
    return () => clearInterval(interval);
  }, [emblaApi]);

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
    <div className="relative group overflow-hidden bg-ink py-2 md:py-4">
      <div className="container-page relative">
        <div className="overflow-hidden rounded-card" ref={emblaRef}>
          <div className="flex">
            {banners.map((banner, index) => {
              const bgGradients = [
                "from-neutral-900 via-zinc-800 to-black border-gold/40",
                "from-emerald-950 via-zinc-900 to-black border-emerald-500/30",
                "from-indigo-950 via-zinc-900 to-black border-indigo-500/30",
                "from-amber-950 via-zinc-900 to-black border-gold/40",
                "from-cyan-950 via-zinc-900 to-black border-cyan-500/30",
                "from-rose-950 via-zinc-900 to-black border-rose-500/30",
              ];
              const gradientClass = bgGradients[index % bgGradients.length];

              return (
                <div
                  key={banner.id}
                  className="relative min-w-full flex-[0_0_100%] select-none"
                >
                  <div
                    className={cn(
                      "relative flex min-h-[200px] flex-col justify-between overflow-hidden rounded-card border bg-gradient-to-r p-6 sm:min-h-[260px] md:min-h-[320px] md:p-12",
                      gradientClass,
                    )}
                  >
                    {/* Background visual element */}
                    <div className="pointer-events-none absolute -right-10 -top-10 size-72 rounded-full bg-gold/10 blur-3xl" />

                    <div className="relative z-10 max-w-xl">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/60 bg-gold/10 px-3 py-1 text-[11px] font-bold text-gold uppercase tracking-wider">
                        ★ Special GM Feature
                      </span>
                      <h2 className="mt-3 text-xl font-black tracking-tight text-white sm:text-3xl md:text-4xl md:leading-tight">
                        {banner.title}
                      </h2>
                      <p className="mt-2 text-xs text-white/80 sm:text-sm max-w-md line-clamp-2">
                        {banner.altText}
                      </p>
                    </div>

                    <div className="relative z-10 mt-6">
                      <Link
                        href={banner.linkUrl || "/products"}
                        className="inline-flex min-h-10 items-center justify-center gap-2 rounded-control bg-primary px-5 text-xs font-bold text-ink transition-transform hover:scale-105 hover:bg-primary/95 sm:min-h-11 sm:text-sm"
                      >
                        <span>Explore Collection</span>
                        <ArrowRight className="size-4" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Prev / Next Buttons */}
        <button
          type="button"
          onClick={() => emblaApi?.scrollPrev()}
          className="absolute left-6 top-1/2 -translate-y-1/2 grid size-10 place-items-center rounded-full bg-white/90 text-ink shadow-lg opacity-0 transition-opacity group-hover:opacity-100 hover:bg-white"
          aria-label="Previous banner"
        >
          <ChevronLeft className="size-5" />
        </button>
        <button
          type="button"
          onClick={() => emblaApi?.scrollNext()}
          className="absolute right-6 top-1/2 -translate-y-1/2 grid size-10 place-items-center rounded-full bg-white/90 text-ink shadow-lg opacity-0 transition-opacity group-hover:opacity-100 hover:bg-white"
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
                "h-1.5 rounded-full transition-all duration-300",
                selectedIndex === i ? "w-6 bg-gold" : "w-1.5 bg-white/40",
              )}
              aria-label={`Go to slide ${i + 1}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
