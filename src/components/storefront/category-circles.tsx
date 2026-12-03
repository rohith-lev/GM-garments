"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import {
  DEFAULT_CATEGORY_CIRCLES,
  type CategoryCircleItem,
} from "@/lib/catalog/category-circles-data";

export { DEFAULT_CATEGORY_CIRCLES, type CategoryCircleItem };

export function CategoryCircles({ items = DEFAULT_CATEGORY_CIRCLES }: { items?: CategoryCircleItem[] }) {
  const scrollContainerRef = React.useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = React.useState(false);
  const [canScrollRight, setCanScrollRight] = React.useState(true);

  const checkScroll = React.useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 10);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 10);
  }, []);

  React.useEffect(() => {
    checkScroll();
    window.addEventListener("resize", checkScroll);
    return () => window.removeEventListener("resize", checkScroll);
  }, [checkScroll]);

  const handleScroll = (direction: "left" | "right") => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const scrollAmount = direction === "left" ? -280 : 280;
    el.scrollBy({ left: scrollAmount, behavior: "smooth" });
  };

  return (
    <div className="relative group/circles w-full">
      {/* Container Card */}
      <div className="relative rounded-2xl bg-white border border-line/80 shadow-xs px-2.5 sm:px-4 py-3 sm:py-3.5 transition-all">
        {/* Left Scroll Button */}
        {canScrollLeft ? (
          <button
            type="button"
            onClick={() => handleScroll("left")}
            aria-label="Scroll left"
            className="hidden md:flex absolute -left-3 top-1/2 -translate-y-1/2 z-20 size-8 sm:size-9 rounded-full bg-white border border-line shadow-md items-center justify-center text-charcoal hover:text-gold hover:border-gold hover:scale-105 active:scale-95 transition-all cursor-pointer"
          >
            <ChevronLeft className="size-4.5" />
          </button>
        ) : null}

        {/* Right Scroll Button */}
        {canScrollRight ? (
          <button
            type="button"
            onClick={() => handleScroll("right")}
            aria-label="Scroll right"
            className="hidden md:flex absolute -right-3 top-1/2 -translate-y-1/2 z-20 size-8 sm:size-9 rounded-full bg-white border border-line shadow-md items-center justify-center text-charcoal hover:text-gold hover:border-gold hover:scale-105 active:scale-95 transition-all cursor-pointer"
          >
            <ChevronRight className="size-4.5" />
          </button>
        ) : null}

        {/* Scrollable Row */}
        <div
          ref={scrollContainerRef}
          onScroll={checkScroll}
          className="flex items-start gap-3 sm:gap-5 md:gap-6 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden scroll-smooth px-1.5 pt-2 pb-1.5"
        >
          {items.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              className="group flex flex-col items-center shrink-0 text-center select-none cursor-pointer focus:outline-hidden w-[72px] sm:w-[84px] md:w-[92px]"
            >
              {/* Circular Avatar Wrapper */}
              <div
                className={cn(
                  "relative size-15 sm:size-18 md:size-20 rounded-full p-0.5 sm:p-1 transition-all duration-300",
                  "flex items-center justify-center shadow-xs",
                  item.isOffer
                    ? "bg-gradient-to-tr from-lime via-lime-soft to-lime-dark group-hover:scale-105"
                    : "bg-gradient-to-b from-white to-page border border-line group-hover:border-lime group-hover:scale-105 group-hover:shadow-md"
                )}
              >
                {/* Inner Image Container */}
                <div className={cn("relative w-full h-full rounded-full overflow-hidden", item.isOffer ? "bg-midnight" : "bg-white")}>
                  <Image
                    src={item.imageUrl}
                    alt={item.name}
                    fill
                    sizes="(max-width: 640px) 60px, 80px"
                    className={cn(
                      "transition-transform duration-300 group-hover:scale-110",
                      item.isOffer ? "object-contain p-1" : "object-cover"
                    )}
                  />
                </div>

                {/* Badge Overlay */}
                {item.badge ? (
                  <span
                    className={cn(
                      "absolute -top-1 -right-1 font-black text-[9px] px-1.5 py-0.5 rounded-full shadow-xs leading-none uppercase tracking-wide",
                      item.isOffer
                        ? "bg-gradient-to-r from-red-600 to-lime-dark text-white animate-pulse"
                        : "bg-charcoal text-lime border border-lime/40"
                    )}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </div>

              {/* Category Name */}
              <span className="mt-1.5 text-[11px] sm:text-xs font-semibold text-charcoal group-hover:text-gold transition-colors line-clamp-1 w-full text-center px-0.5">
                {item.name}
              </span>

              {/* Subtitle / Offer Pill */}
              {item.subtitle ? (
                <span
                  className={cn(
                    "text-[10px] font-bold leading-tight line-clamp-1 w-full text-center px-0.5 mt-0.5",
                    item.isOffer ? "text-lime-dark font-extrabold" : "text-emerald-700"
                  )}
                >
                  {item.subtitle}
                </span>
              ) : null}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
