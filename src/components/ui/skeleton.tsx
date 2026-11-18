import * as React from "react";
import { ChevronLeft, ChevronRight, PackageSearch, TriangleAlert } from "lucide-react";

import { cn } from "@/lib/utils/cn";

type SkeletonVariant = "card" | "row" | "banner" | "table" | "text" | "product-grid" | "pdp";

export function Skeleton({
  variant = "text",
  className,
}: {
  variant?: SkeletonVariant;
  className?: string;
}) {
  if (variant === "product-grid") {
    return (
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {Array.from({ length: 10 }).map((_, index) => (
          <Skeleton key={index} variant="card" />
        ))}
      </div>
    );
  }

  if (variant === "table") {
    return (
      <div className="space-y-2" aria-hidden="true">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="grid grid-cols-[2fr_1fr_1fr_auto] gap-3 rounded-control border border-line bg-surface p-3">
            <div className="skeleton-shimmer h-4 rounded-[2px]" />
            <div className="skeleton-shimmer h-4 rounded-[2px]" />
            <div className="skeleton-shimmer h-4 rounded-[2px]" />
            <div className="skeleton-shimmer h-4 w-16 rounded-[2px]" />
          </div>
        ))}
      </div>
    );
  }

  if (variant === "pdp") {
    return (
      <div className="grid gap-6 md:grid-cols-2" aria-hidden="true">
        <div className="skeleton-shimmer aspect-square rounded-card" />
        <div className="space-y-3">
          <div className="skeleton-shimmer h-4 w-1/3 rounded-[2px]" />
          <div className="skeleton-shimmer h-7 w-4/5 rounded-[2px]" />
          <div className="skeleton-shimmer h-10 w-1/2 rounded-[2px]" />
          <div className="skeleton-shimmer h-16 w-full rounded-[2px]" />
          <div className="skeleton-shimmer h-11 w-full rounded-control" />
        </div>
      </div>
    );
  }

  if (variant === "card") {
    return (
      <div className="overflow-hidden rounded-card border border-line bg-surface">
        <div className="skeleton-shimmer aspect-square" />
        <div className="space-y-2 p-3">
          <div className="skeleton-shimmer h-3 w-1/3 rounded-[2px]" />
          <div className="skeleton-shimmer h-4 w-full rounded-[2px]" />
          <div className="skeleton-shimmer h-4 w-2/3 rounded-[2px]" />
          <div className="skeleton-shimmer h-5 w-1/2 rounded-[2px]" />
        </div>
      </div>
    );
  }

  if (variant === "row") {
    return (
      <div className="flex gap-3 overflow-hidden">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="w-40 shrink-0">
            <Skeleton variant="card" />
          </div>
        ))}
      </div>
    );
  }

  if (variant === "banner") {
    return <div className="skeleton-shimmer aspect-[4/3] w-full rounded-card md:aspect-[16/5]" />;
  }

  return <div className={cn("skeleton-shimmer h-4 w-full rounded-[2px]", className)} />;
}

export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center px-4 py-12 text-center", className)}>
      <span className="grid size-14 place-items-center rounded-full bg-page text-muted">
        <PackageSearch aria-hidden="true" className="size-7" />
      </span>
      <h2 className="mt-4 text-base font-semibold text-ink">{title}</h2>
      {description ? <p className="mt-1 max-w-sm text-sm text-muted">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
  description = "We could not load this right now. Please try again.",
  action,
  className,
}: {
  title?: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center px-4 py-12 text-center", className)}>
      <span className="grid size-14 place-items-center rounded-full bg-danger/10 text-danger">
        <TriangleAlert aria-hidden="true" className="size-7" />
      </span>
      <h2 className="mt-4 text-base font-semibold text-ink">{title}</h2>
      <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

function getPageItems(currentPage: number, totalPages: number): (number | "ellipsis")[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pages = new Set<number>([1, totalPages, currentPage - 1, currentPage, currentPage + 1]);
  const sorted = [...pages].filter((page) => page >= 1 && page <= totalPages).sort((a, b) => a - b);
  const items: (number | "ellipsis")[] = [];

  sorted.forEach((page, index) => {
    const previous = sorted[index - 1];
    if (previous && page - previous > 1) items.push("ellipsis");
    items.push(page);
  });

  return items;
}

export function Pagination({
  currentPage,
  totalPages,
  hrefForPage,
  className,
}: {
  currentPage: number;
  totalPages: number;
  hrefForPage: (page: number) => string;
  className?: string;
}) {
  if (totalPages <= 1) return null;
  const items = getPageItems(currentPage, totalPages);

  return (
    <nav aria-label="Pagination" className={cn("flex items-center justify-center gap-1", className)}>
      <PaginationLink
        href={hrefForPage(Math.max(1, currentPage - 1))}
        disabled={currentPage <= 1}
        aria-label="Previous page"
      >
        <ChevronLeft aria-hidden="true" className="size-4" />
      </PaginationLink>
      {items.map((item, index) =>
        item === "ellipsis" ? (
          <span key={`ellipsis-${index}`} className="grid size-10 place-items-center text-muted" aria-hidden="true">
            &hellip;
          </span>
        ) : (
          <PaginationLink
            key={item}
            href={hrefForPage(item)}
            current={item === currentPage}
            aria-label={`Page ${item}`}
          >
            {item}
          </PaginationLink>
        ),
      )}
      <PaginationLink
        href={hrefForPage(Math.min(totalPages, currentPage + 1))}
        disabled={currentPage >= totalPages}
        aria-label="Next page"
      >
        <ChevronRight aria-hidden="true" className="size-4" />
      </PaginationLink>
    </nav>
  );
}

function PaginationLink({
  href,
  disabled,
  current,
  children,
  ...props
}: React.ComponentProps<"a"> & {
  disabled?: boolean;
  current?: boolean;
}) {
  const classes = cn(
    "grid size-10 place-items-center rounded-control border text-sm font-medium transition-colors",
    current
      ? "border-ink bg-ink text-surface"
      : "border-line bg-surface text-ink hover:border-gold",
    disabled && "pointer-events-none opacity-40",
  );

  if (disabled) {
    return (
      <span aria-disabled="true" className={classes}>
        {children}
      </span>
    );
  }

  return (
    <a href={href} aria-current={current ? "page" : undefined} className={classes} {...props}>
      {children}
    </a>
  );
}
