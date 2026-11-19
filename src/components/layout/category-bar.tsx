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
    <nav aria-label="Product categories" className="relative border-b border-line bg-white shadow-xs">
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
                  className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-charcoal transition-all hover:bg-cream hover:text-charcoal"
                >
                  <Icon className="size-4 text-gold shrink-0" />
                  <span>{cat.name}</span>
                  {hasChildren ? (
                    <ChevronDown className="size-3 text-muted transition-transform group-hover:rotate-180" />
                  ) : null}
                </Link>

                {/* Mega-menu dropdown */}
                {hasChildren && activeMenu === cat.id ? (
                  <div className="absolute left-0 top-full z-50 w-72 rounded-card border border-line bg-white p-3 shadow-xl animate-in fade-in duration-150">
                    <div className="border-b border-line pb-2 mb-2">
                      <p className="text-xs font-bold text-charcoal">Browse {cat.name}</p>
                    </div>
                    <ul className="space-y-1">
                      {cat.children.map((sub) => (
                        <li key={sub.id}>
                          <Link
                            href={`/products?category=${sub.slug}`}
                            className="block rounded-control px-2.5 py-1.5 text-xs font-medium text-charcoal hover:bg-cream hover:text-gold-dark transition-colors"
                          >
                            <p className="font-semibold">{sub.name}</p>
                            {sub.description ? (
                              <p className="text-[10px] text-muted line-clamp-1">{sub.description}</p>
                            ) : null}
                          </Link>
                        </li>
                      ))}
                    </ul>
                    <div className="border-t border-line mt-2 pt-2">
                      <Link
                        href={`/products?category=${cat.slug}`}
                        className="block text-center text-[11px] font-bold text-gold-dark hover:underline"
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

        {/* Deals of the Day Golden Pill (Mockup Right Side) */}
        <Link
          href="/products?discount=20"
          className="flex items-center gap-1.5 rounded-full bg-gold-soft/90 px-4 py-1.5 text-xs font-bold text-charcoal shadow-xs hover:bg-gold transition-colors shrink-0 ml-auto"
        >
          <Tag className="size-3.5 text-charcoal fill-charcoal/20" />
          <span>Deals of the Day</span>
        </Link>
      </div>
    </nav>
  );
}
