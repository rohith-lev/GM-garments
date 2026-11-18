"use client";

import * as React from "react";
import { ChevronDown, X } from "lucide-react";

import { cn } from "@/lib/utils/cn";

export function Chip({
  label,
  selected = false,
  count,
  onClick,
  onRemove,
  className,
}: {
  label: string;
  selected?: boolean;
  count?: number;
  onClick?: () => void;
  onRemove?: () => void;
  className?: string;
}) {
  const classes = cn(
    "inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors",
    selected
      ? "border-ink bg-primary-soft text-ink"
      : "border-line bg-surface text-ink hover:border-gold",
    (onClick || onRemove) && "cursor-pointer",
    className,
  );

  if (onRemove) {
    return (
      <span className={classes}>
        <span>{label}</span>
        {typeof count === "number" ? <span className="text-muted">({count})</span> : null}
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${label} filter`}
          className="-mr-1 grid size-6 place-items-center rounded-full hover:bg-white/70"
        >
          <X aria-hidden="true" className="size-3.5" />
        </button>
      </span>
    );
  }

  return (
    <button type="button" onClick={onClick} aria-pressed={selected} className={classes}>
      <span>{label}</span>
      {typeof count === "number" ? <span className="text-muted">({count})</span> : null}
    </button>
  );
}

export function FilterGroup({
  title,
  count,
  defaultOpen = true,
  children,
}: {
  title: string;
  count?: number;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details open={defaultOpen} className="group border-b border-line py-3">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 py-1 text-sm font-semibold text-ink [&::-webkit-details-marker]:hidden">
        <span>
          {title}
          {typeof count === "number" ? (
            <span className="ml-1 text-xs font-normal text-muted">({count})</span>
          ) : null}
        </span>
        <ChevronDown
          aria-hidden="true"
          className="size-4 text-muted transition-transform duration-200 group-open:rotate-180"
        />
      </summary>
      <div className="pt-2">{children}</div>
    </details>
  );
}
