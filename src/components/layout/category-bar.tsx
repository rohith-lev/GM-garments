"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronDown, Shirt, Sparkles, Footprints, ShoppingBag, Flame, Layers } from "lucide-react";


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
    <nav aria-label="Product categories" className="relative border-b border-line bg-surface shadow-xs">
      <div className="container-page flex items-center justify-between overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex items-center gap-1 md:gap-4 py-2">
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
                  className="flex items-center gap-1.5 rounded-control px-2.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:text-gold-dark hover:bg-page"
                >
                  <Icon className="size-4 text-gold-dark shrink-0" />
                  <span>{cat.name}</span>
                  {hasChildren ? (
                    <ChevronDown className="size-3 text-muted transition-transform group-hover:rotate-180" />
                  ) : null}
                </Link>

                {/* Mega-menu dropdown */}
                {hasChildren && activeMenu === cat.id ? (
                  <div className="absolute left-0 top-full z-50 w-72 rounded-card border border-line bg-surface p-3 shadow-xl animate-in fade-in duration-150">
                    <div className="border-b border-line pb-2 mb-2">
                      <p className="text-xs font-bold text-ink">Browse {cat.name}</p>
                    </div>
                    <ul className="space-y-1">
                      {cat.children.map((sub) => (
                        <li key={sub.id}>
                          <Link
                            href={`/products?category=${sub.slug}`}
                            className="block rounded-control px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-page hover:text-gold-dark transition-colors"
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

          {/* Deals Tab */}
          <Link
            href="/products?discount=20"
            className="flex items-center gap-1.5 rounded-control px-3 py-1.5 text-xs font-bold text-success hover:bg-page shrink-0"
          >
            <Sparkles className="size-4" />
            <span>Deals of the Day</span>
          </Link>
        </div>
      </div>
    </nav>
  );
}
