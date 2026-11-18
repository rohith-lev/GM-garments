"use client";

import { Loader2, Minus, Plus } from "lucide-react";

import { cn } from "@/lib/utils/cn";

export type QuantityStepperProps = {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
  loading?: boolean;
  label?: string;
  className?: string;
};

export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max = 10,
  disabled = false,
  loading = false,
  label = "Quantity",
  className,
}: QuantityStepperProps) {
  const isDisabled = disabled || loading;
  const atMin = value <= min;
  const atMax = value >= max;

  return (
    <div
      className={cn(
        "inline-flex h-11 items-center rounded-control border border-line bg-surface",
        isDisabled && "opacity-60",
        className,
      )}
      role="group"
      aria-label={label}
    >
      <button
        type="button"
        aria-label="Decrease quantity"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={isDisabled || atMin}
        className="grid size-11 place-items-center text-ink transition-colors hover:bg-page disabled:cursor-not-allowed disabled:text-muted/50"
      >
        <Minus aria-hidden="true" className="size-4" />
      </button>
      <span
        className="grid min-w-8 place-items-center text-sm font-semibold tabular-nums"
        aria-live="polite"
        aria-atomic="true"
      >
        {loading ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : value}
      </span>
      <button
        type="button"
        aria-label="Increase quantity"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={isDisabled || atMax}
        className="grid size-11 place-items-center text-ink transition-colors hover:bg-page disabled:cursor-not-allowed disabled:text-muted/50"
      >
        <Plus aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}
