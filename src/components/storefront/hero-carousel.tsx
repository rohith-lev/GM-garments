"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight, ArrowRight } from "lucide-react";

import { cn } from "@/lib/utils/cn";
import { resolveBannerImageUrl } from "@/lib/banners/banner-utils";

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
      className="relative group overflow-hidden bg-page py-2 md:py-3.5"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="container-page relative">
        {/* Carousel Viewport locked to exact 3:1 aspect ratio on both mobile & desktop */}
        <div
          className="overflow-hidden rounded-2xl border border-line shadow-soft w-full aspect-[3/1] bg-[#0A0D14]"
          ref={emblaRef}
        >
          <div className="flex h-full">
            {banners.map((banner, index) => {
              const bgGradients = [
                "from-lime-light via-white to-lime-soft/50 border-lime-soft",
                "from-page via-white to-silver/20 border-line",
                "from-midnight via-[#181A22] to-[#23262E] border-white/10",
                "from-lime-light via-white to-lime-soft/40 border-lime-soft",
              ];
              const gradientClass = bgGradients[index % bgGradients.length];

              const desktopSrc = resolveBannerImageUrl(banner.desktopImagePublicId);
              const mobileSrc = resolveBannerImageUrl(banner.mobileImagePublicId) || desktopSrc;

              return (
                <div
                  key={banner.id}
                  className="relative min-w-full flex-[0_0_100%] h-full select-none"
                >
                  <Link
                    href={banner.linkUrl || "/products"}
                    className="relative block w-full h-full overflow-hidden group cursor-pointer bg-[#0A0D14]"
                  >
                    {/* Responsive Picture/Image Layer */}
                    {mobileSrc && mobileSrc !== desktopSrc ? (
                      <>
                        <div className="relative block sm:hidden size-full">
                          <Image
                            src={mobileSrc}
                            alt={banner.altText || banner.title}
                            fill
                            priority={index === 0}
                            loading={index === 0 ? "eager" : "lazy"}
                            className="object-cover group-hover:scale-[1.01] transition-transform duration-500"
                            sizes="100vw"
                          />
                        </div>
                        <div className="relative hidden sm:block size-full">
                          <Image
                            src={desktopSrc || mobileSrc}
                            alt={banner.altText || banner.title}
                            fill
                            priority={index === 0}
                            loading={index === 0 ? "eager" : "lazy"}
                            className="object-cover group-hover:scale-[1.01] transition-transform duration-500"
                            sizes="(max-width: 1280px) 100vw, 1280px"
                          />
                        </div>
                      </>
                    ) : (
                      <Image
                        src={desktopSrc || mobileSrc}
                        alt={banner.altText || banner.title}
                        fill
                        priority={index === 0}
                        loading={index === 0 ? "eager" : "lazy"}
                        className="object-cover group-hover:scale-[1.01] transition-transform duration-500"
                        sizes="(max-width: 768px) 100vw, 1280px"
                      />
                    )}

                    {/* Non-intrusive Overlay: Keeps the graphic artwork completely clear */}
                    <div className="absolute inset-0 flex flex-col justify-between pointer-events-none text-white">
                      {/* Top Feature Tag: Top-right so it never covers left-side banner headlines/logos */}
                      <div className="flex justify-end p-3 sm:p-5 md:p-6">
                        <span className="hidden sm:inline-flex rounded-full bg-black/60 backdrop-blur-xs border border-lime/40 px-3 py-1 text-[10px] md:text-[11px] font-bold text-lime uppercase tracking-wider shadow-xs">
                          ★ Special Feature
                        </span>
                      </div>

                      {/* Bottom Title & CTA Bar: Subtle gradient restricted ONLY to bottom 40% with generous corner padding */}
                      <div className="mt-auto w-full pt-8 pb-3 sm:pb-4 md:pb-5 px-3.5 sm:px-5 md:px-6 bg-gradient-to-t from-black/90 via-black/45 to-transparent flex flex-row items-end justify-between gap-2.5 sm:gap-4">
                        <div className="max-w-xl pl-0.5">
                          <h3 className="text-[11px] sm:text-base md:text-xl lg:text-2xl font-black text-white tracking-tight drop-shadow-md line-clamp-1">
                            {banner.title}
                          </h3>
                          {banner.altText && banner.altText !== banner.title && (
                            <p className="hidden md:block text-xs text-white/80 line-clamp-1 mt-0.5">
                              {banner.altText}
                            </p>
                          )}
                        </div>

                        <span className="inline-flex items-center gap-1 sm:gap-1.5 rounded-full bg-gold px-2.5 py-1 sm:px-4 sm:py-1.5 text-[10px] sm:text-xs font-black text-[#101116] shadow-md shrink-0 hover:bg-gold-dark transition-colors pointer-events-auto mr-0.5 mb-0.5">
                          <span className="hidden xs:inline">Explore Collection</span>
                          <span className="xs:hidden">Shop</span>
                          <ArrowRight className="size-2.5 sm:size-3" />
                        </span>
                      </div>
                    </div>
                  </Link>
                </div>
              );
            })}
          </div>
        </div>

        {/* Prev / Next Buttons: Hidden on mobile (swipeable by touch), clean on desktop */}
        <button
          type="button"
          onClick={() => emblaApi?.scrollPrev()}
          className="hidden md:grid absolute left-4 md:left-6 top-1/2 -translate-y-1/2 size-10 place-items-center rounded-full border border-line bg-white/95 text-charcoal shadow-md backdrop-blur-sm transition-all hover:bg-cream hover:scale-105 cursor-pointer z-10"
          aria-label="Previous banner"
        >
          <ChevronLeft className="size-5" />
        </button>
        <button
          type="button"
          onClick={() => emblaApi?.scrollNext()}
          className="hidden md:grid absolute right-4 md:right-6 top-1/2 -translate-y-1/2 size-10 place-items-center rounded-full border border-line bg-white/95 text-charcoal shadow-md backdrop-blur-sm transition-all hover:bg-cream hover:scale-105 cursor-pointer z-10"
          aria-label="Next banner"
        >
          <ChevronRight className="size-5" />
        </button>

        {/* Carousel Indicators directly below banner */}
        <div className="mt-2 sm:mt-3 flex justify-center gap-1.5">
          {banners.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => emblaApi?.scrollTo(i)}
              className={cn(
                "h-1.5 sm:h-2 rounded-full transition-all duration-300 cursor-pointer",
                selectedIndex === i ? "w-5 sm:w-6 bg-gold" : "w-1.5 sm:w-2 bg-charcoal/20 hover:bg-charcoal/40",
              )}
              aria-label={`Go to slide ${i + 1}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
