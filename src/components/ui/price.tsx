import { Star } from "lucide-react";

import { cn } from "@/lib/utils/cn";
import { discountPercent, formatPaise } from "@/lib/pricing/money";

export type PriceProps = {
  sellingPaise: number;
  mrpPaise?: number;
  size?: "sm" | "md" | "lg";
  showDiscount?: boolean;
  className?: string;
};

export function Price({
  sellingPaise,
  mrpPaise,
  size = "md",
  showDiscount = true,
  className,
}: PriceProps) {
  const perOff = mrpPaise ? discountPercent(mrpPaise, sellingPaise) : 0;

  return (
    <div className={cn("flex flex-wrap items-baseline gap-x-2 gap-y-0.5", className)}>
      <span
        className={cn(
          "font-bold tabular-nums text-ink",
          size === "sm" && "text-sm",
          size === "md" && "text-base",
          size === "lg" && "text-xl",
        )}
      >
        {formatPaise(sellingPaise)}
      </span>
      {mrpPaise && mrpPaise > sellingPaise ? (
        <span className="text-xs text-muted line-through tabular-nums">
          {formatPaise(mrpPaise)}
        </span>
      ) : null}
      {showDiscount && perOff > 0 ? (
        <span className="text-xs font-semibold text-success-text">{perOff}% off</span>
      ) : null}
    </div>
  );
}

export function DiscountText({ percent }: { percent: number }) {
  if (percent <= 0) return null;
  return <span className="text-xs font-semibold text-success-text">{percent}% off</span>;
}

export type RatingPillProps = {
  rating: number;
  count?: number;
  className?: string;
};

export function RatingPill({ rating, count, className }: RatingPillProps) {
  if (rating <= 0) return null;
  return (
    <span
      className={cn(
        "inline-flex min-h-5 items-center gap-1 rounded-full bg-ink px-1.5 py-0.5 text-[11px] font-semibold text-surface",
        className,
      )}
      aria-label={`${rating.toFixed(1)} out of 5 stars${typeof count === "number" ? `, ${count} ratings` : ""}`}
    >
      {rating.toFixed(1)}
      <Star aria-hidden="true" className="size-3 fill-gold text-gold" />
      {typeof count === "number" ? (
        <span className="font-normal text-surface/70">({count})</span>
      ) : null}
    </span>
  );
}
