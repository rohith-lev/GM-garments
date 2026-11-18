import * as React from "react";
import { ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils/cn";

type BadgeVariant =
  | "offer"
  | "discount"
  | "neutral"
  | "stock"
  | "out-of-stock"
  | "success"
  | "danger"
  | "gold"
  | "status";

const variants: Record<BadgeVariant, string> = {
  offer: "bg-ink text-primary",
  discount: "bg-success/10 text-success-text",
  neutral: "bg-page text-muted",
  stock: "bg-primary-soft text-ink",
  "out-of-stock": "bg-page text-muted",
  success: "bg-success/10 text-success-text",
  danger: "bg-danger/10 text-danger",
  gold: "border border-gold/40 bg-primary-soft text-ink",
  status: "border border-line bg-surface text-ink",
};

export type BadgeProps = React.HTMLAttributes<HTMLSpanElement> & {
  variant?: BadgeVariant;
};

export function Badge({ variant = "neutral", className, ...props }: BadgeProps) {
  return (
    <span
      {...props}
      className={cn(
        "inline-flex min-h-6 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold leading-4",
        variants[variant],
        className,
      )}
    />
  );
}

export function OfferBadge({ children }: { children: React.ReactNode }) {
  return <Badge variant="offer">{children}</Badge>;
}

export function Breadcrumb({
  items,
  className,
}: {
  items: { label: string; href?: string }[];
  className?: string;
}) {
  return (
    <nav aria-label="Breadcrumb" className={cn("overflow-x-auto", className)}>
      <ol className="flex items-center gap-1 whitespace-nowrap text-xs text-muted">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`} className="flex items-center gap-1">
              {index > 0 ? <ChevronRight aria-hidden="true" className="size-3" /> : null}
              {item.href && !isLast ? (
                <a href={item.href} className="hover:text-ink hover:underline">
                  {item.label}
                </a>
              ) : (
                <span aria-current={isLast ? "page" : undefined} className="text-ink">
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
