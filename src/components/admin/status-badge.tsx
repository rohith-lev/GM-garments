import * as React from "react";
import { cn } from "@/lib/utils/cn";

export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const normalized = status.toUpperCase();

  let styles = "bg-surface-alt text-muted border-line";

  if (normalized === "PUBLISHED" || normalized === "LIVE" || normalized === "ACTIVE") {
    styles = "bg-emerald-50 text-emerald-700 border-emerald-200";
  } else if (normalized === "DRAFT" || normalized === "SCHEDULED") {
    styles = "bg-amber-50 text-amber-700 border-amber-200";
  } else if (normalized === "ARCHIVED" || normalized === "EXPIRED" || normalized === "INACTIVE") {
    styles = "bg-rose-50 text-rose-700 border-rose-200";
  }

  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider border",
        styles,
        className,
      )}
    >
      {normalized}
    </span>
  );
}

