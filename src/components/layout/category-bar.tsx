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
  const navRef = React.useRef<HTMLElement>(null);

  React.useEffect(() => {
    if (!activeMenu) return;
    const onPointerDown = (e: PointerEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setActiveMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveMenu(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [activeMenu]);

  const activeCategory = React.useMemo(
    () => categories.find((c) => c.id === activeMenu && c.children?.length > 0) ?? null,
    [categories, activeMenu],
  );

  return (
    <nav
      ref={navRef}
      aria-label="Product categories"
      className="relative z-30 border-b border-[#222631] bg-[#14161C] shadow-sm w-full max-w-full"
    >
      <div className="container-page flex items-center gap-1.5 md:gap-3 overflow-x-auto md:overflow-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden py-2 min-w-0">
        <div className="flex items-center gap-1 md:gap-3 shrink-0">
          {categories.map((cat) => {
            const Icon = categoryIconMap[cat.slug] || Layers;
            const hasChildren = cat.children && cat.children.length > 0;
            const isOpen = activeMenu === cat.id;

            return (
              <div
                key={cat.id}
                className="relative group shrink-0"
                onMouseEnter={() => hasChildren && setActiveMenu(cat.id)}
                onMouseLeave={() => setActiveMenu(null)}
              >
                <div className="flex items-center">
                  <Link
                    href={`/products?category=${cat.slug}`}
                    onClick={() => setActiveMenu(null)}
                    className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-[#E2E5EB] transition-all hover:bg-[#1F232D] hover:text-white whitespace-nowrap"
                  >
                    <Icon className="size-4 text-gold shrink-0" />
                    <span>{cat.name}</span>
                  </Link>
                  {hasChildren ? (
                    <button
                      type="button"
                      aria-label={`Toggle ${cat.name} subcategories`}
                      aria-expanded={isOpen}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setActiveMenu((prev) => (prev === cat.id ? null : cat.id));
                      }}
                      className="p-1.5 -ml-1.5 rounded-full text-[#8E95A5] hover:text-white hover:bg-[#1F232D] transition-colors"
                    >
                      <ChevronDown
                        className={`size-3 transition-transform ${isOpen ? "rotate-180 text-gold" : "group-hover:rotate-180"}`}
                      />
                    </button>
                  ) : null}
                </div>

                {/* Desktop Mega-menu dropdown */}
                {hasChildren && isOpen ? (
                  <div className="hidden md:block absolute left-0 top-full z-50 w-72 rounded-card border border-[#2B303D] bg-[#171920] p-3 shadow-2xl animate-in fade-in duration-150">
                    <div className="border-b border-[#242833] pb-2 mb-2">
                      <p className="text-xs font-bold text-white">Browse {cat.name}</p>
                    </div>
                    <ul className="space-y-1">
                      {cat.children.map((sub) => (
                        <li key={sub.id}>
                          <Link
                            href={`/products?category=${sub.slug}`}
                            onClick={() => setActiveMenu(null)}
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
                        onClick={() => setActiveMenu(null)}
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

        {/* Curated Combo Bundles Strip Link */}
        <Link
          href="/offers"
          className="flex items-center gap-1.5 rounded-full bg-[#1A1D24] border border-gold/30 hover:border-gold px-3.5 py-1 text-xs font-bold text-gold hover:text-white transition-all shrink-0 whitespace-nowrap md:ml-auto"
        >
          <Sparkles className="size-3.5 text-gold" />
          <span>Curated Combo Bundles</span>
          <span className="text-[10px] text-gold font-bold">&rarr;</span>
        </Link>
      </div>

      {/* Mobile full-width dropdown rendered outside overflow-x-auto so it never clips */}
      {activeCategory ? (
        <div className="md:hidden absolute left-0 right-0 top-full z-50 border-b border-[#2B303D] bg-[#171920] p-3 shadow-2xl">
          <div className="flex items-center justify-between border-b border-[#242833] pb-2 mb-2">
            <p className="text-xs font-bold text-white">Browse {activeCategory.name}</p>
            <button
              type="button"
              onClick={() => setActiveMenu(null)}
              className="text-[11px] font-semibold text-[#8E95A5] hover:text-white px-2 py-0.5"
            >
              Close
            </button>
          </div>
          <ul className="grid grid-cols-1 gap-1 max-h-64 overflow-y-auto">
            {activeCategory.children.map((sub) => (
              <li key={sub.id}>
                <Link
                  href={`/products?category=${sub.slug}`}
                  onClick={() => setActiveMenu(null)}
                  className="block rounded-control px-2.5 py-2 text-xs font-medium text-[#E2E5EB] hover:bg-[#222631] hover:text-gold transition-colors"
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
              href={`/products?category=${activeCategory.slug}`}
              onClick={() => setActiveMenu(null)}
              className="block text-center text-xs font-bold text-gold hover:underline py-1"
            >
              Explore all in {activeCategory.name} &rarr;
            </Link>
          </div>
        </div>
      ) : null}
    </nav>
  );
}
