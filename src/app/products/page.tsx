import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Filter, SlidersHorizontal, X } from "lucide-react";

import { prisma } from "@/lib/db";
import { getCategoryTree, listStorefrontProducts } from "@/lib/catalog/queries";
import { productListQuerySchema } from "@/lib/validation/catalog";
import { type ProductCardDto } from "@/lib/catalog/serializers";
import { StorefrontHeader } from "@/components/layout/storefront-header";
import { StorefrontFooter } from "@/components/layout/storefront-footer";
import { CategoryBar } from "@/components/layout/category-bar";
import { ProductCard, type ProductCardData } from "@/components/ui/product-card";
import { getCategoryKeywords } from "@/lib/seo/keywords";
import { cn } from "@/lib/utils/cn";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const category = typeof params.category === "string" ? params.category.trim() : "";
  const discount = typeof params.discount === "string" ? params.discount.trim() : "";

  let title = "Shop Surplus Export Garments";
  let description =
    "Browse Tirupur export surplus shirts, t-shirts, activewear, footwear, and bags at factory-direct prices.";

  if (q) {
    title = `Search: "${q}"`;
    description = `Search results for "${q}" in GM Garments Tirupur export surplus catalog.`;
  } else if (category) {
    const label = category
      .split("-")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
    title = `${label} Surplus Collection`;
    description = `Shop ${label} export surplus apparel and essentials at GM Garments Tirupur.`;
  } else if (discount) {
    title = `Deals & ${discount}%+ Off Surplus Garments`;
    description = `Save ${discount}% or more on Tirupur export surplus garments at GM Garments.`;
  }

  const canonical = category ? `/products?category=${encodeURIComponent(category)}` : "/products";

  return {
    title,
    description,
    keywords: getCategoryKeywords(category),
    alternates: { canonical },
    openGraph: {
      title: `${title} | GM Garments`,
      description,
      url: canonical,
      type: "website",
    },
  };
}

export const dynamic = "force-dynamic";

type ProductsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function mapDtoToCardData(dto: ProductCardDto): ProductCardData {
  return {
    id: dto.id,
    href: `/products/${dto.slug}`,
    name: dto.name,
    brandName: dto.brandName,
    imageUrl: dto.imageUrl,
    secondImageUrl: dto.secondImageUrl,
    sellingPaise: dto.minPricePaise,
    mrpPaise: dto.maxMrpPaise,
    ratingAvg: dto.ratingAvg,
    ratingCount: dto.ratingCount,
    outOfStock: !dto.inStock,
    offerLabel: dto.discountPercent > 0 ? `${dto.discountPercent}% OFF` : undefined,
  };
}

export default async function ProductsPage({ searchParams }: ProductsPageProps) {
  const resolvedParams = await searchParams;

  const q = typeof resolvedParams.q === "string" ? resolvedParams.q : undefined;
  const category = typeof resolvedParams.category === "string" ? resolvedParams.category : undefined;
  const brand = typeof resolvedParams.brand === "string" ? resolvedParams.brand : undefined;
  const minPrice = typeof resolvedParams.minPrice === "string" ? Number(resolvedParams.minPrice) : undefined;
  const maxPrice = typeof resolvedParams.maxPrice === "string" ? Number(resolvedParams.maxPrice) : undefined;
  const rating = typeof resolvedParams.rating === "string" ? Number(resolvedParams.rating) : undefined;
  const discount = typeof resolvedParams.discount === "string" ? Number(resolvedParams.discount) : undefined;
  const inStock = resolvedParams.inStock === "true";
  const sort =
    typeof resolvedParams.sort === "string"
      ? resolvedParams.sort
      : q
        ? "relevance"
        : "popular";
  const page = typeof resolvedParams.page === "string" ? Math.max(1, Number(resolvedParams.page) || 1) : 1;

  // Fetch Category Tree
  const categoryTree = await getCategoryTree();

  // Fetch Brands for filter sidebar
  const brands = await prisma.brand.findMany({
    where: { isActive: true },
    select: { id: true, name: true, slug: true },
    orderBy: { position: "asc" },
  });

  // Parse storefront list query through Zod schema safely
  const parsedResult = productListQuerySchema.safeParse({
    q,
    category,
    brand,
    minPrice: minPrice ? String(minPrice * 100) : undefined,
    maxPrice: maxPrice ? String(maxPrice * 100) : undefined,
    rating: rating && !Number.isNaN(rating) ? String(rating) : undefined,
    discount: discount && !Number.isNaN(discount) ? String(discount) : undefined,
    inStock: inStock ? "true" : undefined,
    sort: ["popular", "price-asc", "price-desc", "newest", "rating", "relevance", "discount"].includes(sort)
      ? sort
      : "popular",
    page: String(page),
    perPage: "24",
  });
  const parsedQuery = parsedResult.success
    ? parsedResult.data
    : productListQuerySchema.parse({ sort: "popular", page: "1", perPage: "24" });

  // Fetch matching products from real DB
  const listing = await listStorefrontProducts(parsedQuery);

  const cards = listing.items.map(mapDtoToCardData);

  // Helper to build filter URLs
  const createFilterUrl = (overrides: Record<string, string | number | boolean | null>) => {
    const current = new URLSearchParams();
    if (q) current.set("q", q);
    if (category) current.set("category", category);
    if (brand) current.set("brand", brand);
    if (minPrice) current.set("minPrice", String(minPrice));
    if (maxPrice) current.set("maxPrice", String(maxPrice));
    if (rating) current.set("rating", String(rating));
    if (discount) current.set("discount", String(discount));
    if (inStock) current.set("inStock", "true");
    if (sort) current.set("sort", sort);

    const isPageOverride = "page" in overrides;

    Object.entries(overrides).forEach(([key, val]) => {
      if (val === null || val === undefined || val === false) {
        current.delete(key);
      } else {
        current.set(key, String(val));
      }
    });

    if (!isPageOverride) {
      current.delete("page"); // Reset page only when filter changes
    } else if (overrides.page === 1) {
      current.delete("page"); // Page 1 is default, keep URL clean
    }

    const qs = current.toString();
    return qs ? `/products?${qs}` : "/products";
  };

  const activeFiltersCount = [category, brand, minPrice, maxPrice, rating, discount, inStock].filter(Boolean).length;

  return (
    <div className="min-h-screen bg-page flex flex-col">
      <StorefrontHeader />
      <CategoryBar categories={categoryTree} />

      <main className="container-page flex-1 py-4 md:py-6 pb-24 md:pb-6 w-full max-w-full overflow-x-hidden">
        {/* Breadcrumbs */}
        <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1.5 text-xs text-muted">
          <Link href="/" className="hover:text-ink">Home</Link>
          <ChevronRight className="size-3" />
          <span className="font-semibold text-ink">
            {q ? `Search: "${q}"` : category ? category.replace(/-/g, " ").toUpperCase() : "All Products"}
          </span>
        </nav>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_1fr]">
          {/* LEFT SIDEBAR: Flipkart Faceted Filter Panel */}
          <aside className="hidden lg:block space-y-5 rounded-2xl border border-line bg-white/95 p-5 shadow-soft backdrop-blur-sm h-fit">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="size-4 text-gold-dark" />
                <h2 className="text-sm font-bold text-ink">Filters</h2>
              </div>
              {activeFiltersCount > 0 ? (
                <Link
                  href={q ? `/products?q=${encodeURIComponent(q)}` : "/products"}
                  className="text-[11px] font-bold text-gold-dark hover:underline"
                >
                  CLEAR ALL
                </Link>
              ) : null}
            </div>

            {/* Categories */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted mb-2">Categories</h3>
              <ul className="space-y-1.5 text-xs">
                {categoryTree.map((cat) => (
                  <li key={cat.id}>
                    <Link
                      href={createFilterUrl({ category: category === cat.slug ? null : cat.slug })}
                      className={cn(
                        "block rounded-control px-2 py-1 font-medium transition-colors hover:bg-page",
                        category === cat.slug ? "bg-primary font-bold text-ink" : "text-ink",
                      )}
                    >
                      {cat.name}
                    </Link>
                    {/* Subcategories if category matches */}
                    {cat.children && (category === cat.slug || cat.children.some((c) => c.slug === category)) ? (
                      <ul className="ml-3 mt-1 space-y-1 border-l-2 border-line pl-2 text-[11px]">
                        {cat.children.map((sub) => (
                          <li key={sub.id}>
                            <Link
                              href={createFilterUrl({ category: sub.slug })}
                              className={cn(
                                "block rounded-control px-1.5 py-0.5 hover:text-gold-dark",
                                category === sub.slug ? "font-bold text-gold-dark" : "text-muted",
                              )}
                            >
                              {sub.name}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>

            {/* Price Range */}
            <div className="border-t border-line pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted mb-2.5">Price Range</h3>
              <div className="space-y-1 text-xs">
                {[
                  { label: "Under ₹999", min: null, max: 999 },
                  { label: "₹1,000 – ₹1,999", min: 1000, max: 1999 },
                  { label: "₹2,000 – ₹3,499", min: 2000, max: 3499 },
                  { label: "₹3,500 & Above", min: 3500, max: null },
                ].map((tier) => {
                  const isSelected = minPrice === (tier.min ?? undefined) && maxPrice === (tier.max ?? undefined);
                  return (
                    <Link
                      key={tier.label}
                      href={createFilterUrl({
                        minPrice: isSelected ? null : tier.min,
                        maxPrice: isSelected ? null : tier.max,
                      })}
                      className={cn(
                        "flex items-center justify-between rounded-control px-2 py-1.5 hover:bg-page transition-colors",
                        isSelected ? "bg-primary font-bold text-ink" : "text-ink",
                      )}
                    >
                      <span>{tier.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Brands */}
            <div className="border-t border-line pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted mb-2.5">Brands</h3>
              <div className="space-y-1 max-h-48 overflow-y-auto [scrollbar-width:thin] text-xs">
                {brands.map((b) => {
                  const isSelected = brand === b.slug;
                  return (
                    <Link
                      key={b.id}
                      href={createFilterUrl({ brand: isSelected ? null : b.slug })}
                      className={cn(
                        "flex items-center gap-2 rounded-control px-2 py-1 hover:bg-page transition-colors",
                        isSelected ? "bg-primary font-bold text-ink" : "text-ink",
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        readOnly
                        className="size-3.5 rounded border-line text-primary focus:ring-gold pointer-events-none"
                      />
                      <span className="truncate">{b.name}</span>
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Customer Rating */}
            <div className="border-t border-line pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted mb-2.5">Customer Rating</h3>
              <div className="space-y-1 text-xs">
                {[4, 3].map((stars) => {
                  const isSelected = rating === stars;
                  return (
                    <Link
                      key={stars}
                      href={createFilterUrl({ rating: isSelected ? null : stars })}
                      className={cn(
                        "flex items-center gap-2 rounded-control px-2 py-1.5 hover:bg-page transition-colors",
                        isSelected ? "bg-primary font-bold text-ink" : "text-ink",
                      )}
                    >
                      <div className="flex items-center gap-1 rounded bg-success px-1.5 py-0.5 text-[10px] font-bold text-white">
                        <span>{stars}★</span>
                      </div>
                      <span>& above</span>
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Discounts */}
            <div className="border-t border-line pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted mb-2.5">Discount</h3>
              <div className="space-y-1 text-xs">
                {[50, 40, 30, 20, 10].map((disc) => {
                  const isSelected = discount === disc;
                  return (
                    <Link
                      key={disc}
                      href={createFilterUrl({ discount: isSelected ? null : disc })}
                      className={cn(
                        "flex items-center justify-between rounded-control px-2 py-1 hover:bg-page transition-colors",
                        isSelected ? "bg-primary font-bold text-ink" : "text-ink",
                      )}
                    >
                      <span>{disc}% or more</span>
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Availability */}
            <div className="border-t border-line pt-4">
              <Link
                href={createFilterUrl({ inStock: inStock ? null : true })}
                className={cn(
                  "flex items-center gap-2 rounded-control px-2 py-1.5 hover:bg-page text-xs transition-colors",
                  inStock ? "bg-primary font-bold text-ink" : "text-ink",
                )}
              >
                <input
                  type="checkbox"
                  checked={inStock}
                  readOnly
                  className="size-3.5 rounded border-line text-primary focus:ring-gold pointer-events-none"
                />
                <span>In-Stock Only</span>
              </Link>
            </div>
          </aside>

          {/* RIGHT COLUMN: Results Toolbar, Grid & Pagination */}
          <div className="space-y-4">
            {/* Toolbar */}
            <div className="flex flex-col gap-3 rounded-2xl border border-line bg-white/95 p-4 shadow-soft backdrop-blur-sm sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="text-base font-bold text-ink">
                  {q ? `Search results for "${q}"` : category ? category.replace(/-/g, " ") : "Catalog Products"}
                </h1>
                <p className="text-xs text-muted mt-0.5">
                  Showing {cards.length === 0 ? "0" : `${(page - 1) * 24 + 1}–${Math.min(page * 24, listing.total)}`} of{" "}
                  <strong className="text-ink">{listing.total}</strong> products
                </p>
              </div>

              {/* Mobile/Tablet Quick Filters Drawer (shown below lg) */}
              <details className="lg:hidden rounded-lg border border-line bg-page p-2.5 text-xs">
                <summary className="flex cursor-pointer items-center justify-between font-bold text-ink list-none">
                  <span className="flex items-center gap-1.5">
                    <Filter className="size-3.5 text-gold-dark" />
                    Filter Products {activeFiltersCount > 0 ? `(${activeFiltersCount})` : ""}
                  </span>
                  <ChevronRight className="size-4 text-muted" />
                </summary>
                <div className="mt-3 space-y-3 border-t border-line pt-3">
                  <div className="flex flex-wrap gap-1.5">
                    {categoryTree.map((cat) => (
                      <Link
                        key={cat.id}
                        href={createFilterUrl({ category: category === cat.slug ? null : cat.slug })}
                        className={cn(
                          "rounded-full border px-2.5 py-1 text-[11px] font-semibold",
                          category === cat.slug
                            ? "border-gold bg-gold text-charcoal"
                            : "border-line bg-surface text-ink",
                        )}
                      >
                        {cat.name}
                      </Link>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: "Under ₹499", min: null, max: 499 },
                      { label: "₹500–₹999", min: 500, max: 999 },
                      { label: "30%+ Off", discount: 30 },
                      { label: "4★ & Above", rating: 4 },
                      { label: "In Stock", inStock: true },
                    ].map((quick, idx) => (
                      <Link
                        key={idx}
                        href={
                          "discount" in quick
                            ? createFilterUrl({ discount: discount === quick.discount ? null : quick.discount! })
                            : "rating" in quick
                              ? createFilterUrl({ rating: rating === quick.rating ? null : quick.rating! })
                              : "inStock" in quick
                                ? createFilterUrl({ inStock: inStock ? null : "true" })
                                : createFilterUrl({ minPrice: quick.min, maxPrice: quick.max })
                        }
                        className="rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink"
                      >
                        {quick.label}
                      </Link>
                    ))}
                  </div>
                </div>
              </details>

              {/* Sort Tabs (Flipkart Style) */}
              <div className="flex items-center gap-1 text-xs overflow-x-auto [scrollbar-width:none]">
                <span className="text-muted font-semibold mr-1 shrink-0">Sort By:</span>
                {[
                  ...(q ? [{ label: "Relevance", value: "relevance" }] : []),
                  { label: "Featured & Top Offers", value: "popular" },
                  { label: "Highest Discount", value: "discount" },
                  { label: "Price -- Low to High", value: "price-asc" },
                  { label: "Price -- High to Low", value: "price-desc" },
                  { label: "Customer Rating", value: "rating" },
                  { label: "Newest First", value: "newest" },
                ].map((s) => (
                    <Link
                      key={s.value}
                      href={createFilterUrl({ sort: s.value })}
                      className={cn(
                        "shrink-0 rounded-full px-3 py-1.5 font-semibold transition-all",
                        sort === s.value
                          ? "bg-gold text-charcoal font-bold shadow-xs"
                          : "text-muted hover:text-charcoal hover:bg-cream",
                      )}
                    >
                    {s.label}
                  </Link>
                ))}
              </div>
            </div>

            {/* Active Filters Bar */}
            {activeFiltersCount > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted">Applied:</span>
                {category ? (
                  <Link
                    href={createFilterUrl({ category: null })}
                    className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-ink hover:bg-page"
                  >
                    <span>Category: {category}</span>
                    <X className="size-3" />
                  </Link>
                ) : null}
                {brand ? (
                  <Link
                    href={createFilterUrl({ brand: null })}
                    className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-ink hover:bg-page"
                  >
                    <span>Brand: {brand}</span>
                    <X className="size-3" />
                  </Link>
                ) : null}
                {minPrice || maxPrice ? (
                  <Link
                    href={createFilterUrl({ minPrice: null, maxPrice: null })}
                    className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-ink hover:bg-page"
                  >
                    <span>Price: ₹{minPrice ?? 0} – ₹{maxPrice ?? "Above"}</span>
                    <X className="size-3" />
                  </Link>
                ) : null}
                {discount ? (
                  <Link
                    href={createFilterUrl({ discount: null })}
                    className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-ink hover:bg-page"
                  >
                    <span>{discount}%+ Off</span>
                    <X className="size-3" />
                  </Link>
                ) : null}
                {rating ? (
                  <Link
                    href={createFilterUrl({ rating: null })}
                    className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-ink hover:bg-page"
                  >
                    <span>{rating}★ & Above</span>
                    <X className="size-3" />
                  </Link>
                ) : null}
                {inStock ? (
                  <Link
                    href={createFilterUrl({ inStock: null })}
                    className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-ink hover:bg-page"
                  >
                    <span>In Stock Only</span>
                    <X className="size-3" />
                  </Link>
                ) : null}
                <Link
                  href={createFilterUrl({
                    category: null,
                    brand: null,
                    minPrice: null,
                    maxPrice: null,
                    rating: null,
                    discount: null,
                    inStock: null,
                  })}
                  className="text-xs font-bold text-danger hover:underline ml-2"
                >
                  Clear All
                </Link>
              </div>
            ) : null}

            {/* Product Grid */}
            {cards.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-card border border-line bg-surface p-12 text-center">
                <Filter className="size-12 text-muted/40" />
                <h3 className="mt-3 text-base font-bold text-ink">No matching products found</h3>
                <p className="mt-1 text-xs text-muted max-w-sm">
                  Try clearing some filters or searching with different keywords.
                </p>
                <Link
                  href="/products"
                  className="mt-4 rounded-control bg-primary px-5 py-2.5 text-xs font-bold text-ink"
                >
                  View All Products
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {cards.map((card) => (
                  <ProductCard key={card.id} product={card} />
                ))}
              </div>
            )}

            {/* Pagination Controls */}
            {listing.totalPages > 1 ? (
              <div className="flex items-center justify-between border-t border-line bg-surface p-3.5 rounded-card">
                <Link
                  href={createFilterUrl({ page: Math.max(1, page - 1) })}
                  className={cn(
                    "rounded-control border border-line px-3.5 py-2 text-xs font-bold transition-colors",
                    page <= 1 ? "pointer-events-none opacity-40" : "hover:bg-page text-ink",
                  )}
                  aria-disabled={page <= 1}
                >
                  &larr; Previous
                </Link>

                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <span className="sm:hidden text-muted">
                    Page {page} of {listing.totalPages}
                  </span>
                  <div className="hidden sm:flex items-center gap-1">
                    {Array.from({ length: Math.min(5, listing.totalPages) }, (_, i) => {
                      let pageNum = i + 1;
                      if (listing.totalPages > 5) {
                        if (page <= 3) pageNum = i + 1;
                        else if (page >= listing.totalPages - 2) pageNum = listing.totalPages - 4 + i;
                        else pageNum = page - 2 + i;
                      }
                      const isActive = pageNum === page;
                      return (
                        <Link
                          key={pageNum}
                          href={createFilterUrl({ page: pageNum })}
                          className={cn(
                            "grid size-8 place-items-center rounded-lg border text-xs font-bold transition-colors",
                            isActive
                              ? "border-gold bg-gold text-charcoal shadow-xs"
                              : "border-line bg-surface text-ink hover:bg-page hover:border-gold/50",
                          )}
                        >
                          {pageNum}
                        </Link>
                      );
                    })}
                    {listing.totalPages > 5 && page < listing.totalPages - 2 && (
                      <span className="px-1 text-muted">...</span>
                    )}
                    {listing.totalPages > 5 && page < listing.totalPages - 2 && (
                      <Link
                        href={createFilterUrl({ page: listing.totalPages })}
                        className="grid size-8 place-items-center rounded-lg border border-line bg-surface text-xs font-bold text-ink hover:bg-page"
                      >
                        {listing.totalPages}
                      </Link>
                    )}
                  </div>
                </div>

                <Link
                  href={createFilterUrl({ page: Math.min(listing.totalPages, page + 1) })}
                  className={cn(
                    "rounded-control border border-line px-3.5 py-2 text-xs font-bold transition-colors",
                    page >= listing.totalPages ? "pointer-events-none opacity-40" : "hover:bg-page text-ink",
                  )}
                  aria-disabled={page >= listing.totalPages}
                >
                  Next &rarr;
                </Link>
              </div>
            ) : null}
          </div>
        </div>
      </main>

      <StorefrontFooter />
    </div>
  );
}
