"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronDown, Shirt, Sparkles, Footprints, ShoppingBag, Flame, Layers, Tag } from "lucide-react";


export type CategoryBarItem = {
  id: string;
  name: string;
  slug: string;
  path: string;
  iconName?: string | null;
  children: {
    id: string;
    name: string;
    slug: string;
    path: string;
    description?: string | null;
  }[];
};

const categoryIconMap: Record<string, React.ElementType> = {
  men: Shirt,
  women: Sparkles,
  "activewear-fitness": Flame,
  footwear: Footprints,
  "bags-luggage": ShoppingBag,
};

export function CategoryBar({ categories }: { categories: CategoryBarItem[] }) {
  const [activeMenu, setActiveMenu] = React.useState<string | null>(null);

  return (
    <nav aria-label="Product categories" className="relative border-b border-[#222631] bg-[#14161C] shadow-sm">
      <div className="container-page flex items-center justify-between gap-3 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden py-2">
        <div className="flex items-center gap-1 md:gap-3">
          {categories.map((cat) => {
            const Icon = categoryIconMap[cat.slug] || Layers;
            const hasChildren = cat.children && cat.children.length > 0;

            return (
              <div
                key={cat.id}
                className="relative group shrink-0"
                onMouseEnter={() => hasChildren && setActiveMenu(cat.id)}
                onMouseLeave={() => setActiveMenu(null)}
              >
                <Link
                  href={`/products?category=${cat.slug}`}
                  className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-[#E2E5EB] transition-all hover:bg-[#1F232D] hover:text-white"
                >
                  <Icon className="size-4 text-gold shrink-0" />
                  <span>{cat.name}</span>
                  {hasChildren ? (
                    <ChevronDown className="size-3 text-[#8E95A5] transition-transform group-hover:rotate-180" />
                  ) : null}
                </Link>

                {/* Mega-menu dropdown */}
                {hasChildren && activeMenu === cat.id ? (
                  <div className="absolute left-0 top-full z-50 w-72 rounded-card border border-[#2B303D] bg-[#171920] p-3 shadow-2xl animate-in fade-in duration-150">
                    <div className="border-b border-[#242833] pb-2 mb-2">
                      <p className="text-xs font-bold text-white">Browse {cat.name}</p>
                    </div>
                    <ul className="space-y-1">
                      {cat.children.map((sub) => (
                        <li key={sub.id}>
                          <Link
                            href={`/products?category=${sub.slug}`}
                            className="block rounded-control px-2.5 py-1.5 text-xs font-medium text-[#E2E5EB] hover:bg-[#222631] hover:text-gold transition-colors"
                          >
                            <p className="font-semibold text-white">{sub.name}</p>
                            {sub.description ? (
                              <p className="text-[10px] text-[#8E95A5] line-clamp-1">{sub.description}</p>
                            ) : null}
                          </Link>
                        </li>
                      ))}
                    </ul>
                    <div className="border-t border-[#242833] mt-2 pt-2">
                      <Link
                        href={`/products?category=${cat.slug}`}
                        className="block text-center text-[11px] font-bold text-gold hover:underline"
                      >
                        Explore all in {cat.name} &rarr;
                      </Link>
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        {/* Special Offers & Combo Deals Golden Pill */}
        <Link
          href="/offers"
          className="flex items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-black text-[#101116] shadow-xs hover:bg-primary-dark transition-all shrink-0 ml-auto"
        >
          <Flame className="size-3.5 text-[#101116] animate-pulse" />
          <span>Offers &amp; Combos</span>
          <span className="rounded bg-black px-1.5 py-0.2 text-[9px] font-black text-white uppercase">
            HOT
          </span>
        </Link>
      </div>
    </nav>
  );
}
