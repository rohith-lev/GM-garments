import Link from "next/link";

import { cn } from "@/lib/utils/cn";

export function Wordmark({
  onDark = false,
  compact = false,
  className,
}: {
  onDark?: boolean;
  compact?: boolean;
  className?: string;
}) {
  return (
    <Link
      href="/"
      aria-label="GM Garments home"
      className={cn("inline-flex min-h-11 items-center gap-2.5", className)}
    >
      <span
        className={cn(
          "grid size-8 place-items-center rounded-control border text-xs font-bold",
          onDark ? "border-gold text-white" : "border-ink text-ink",
        )}
        aria-hidden="true"
      >
        GM
      </span>
      {!compact ? (
        <span className="leading-none">
          <span
            className={cn(
              "block text-sm font-bold tracking-tight",
              onDark ? "text-white" : "text-ink",
            )}
          >
            GM Garments
          </span>
          <span className="mt-1 block h-0.5 w-6 bg-gold" aria-hidden="true" />
        </span>
      ) : null}
    </Link>
  );
}
