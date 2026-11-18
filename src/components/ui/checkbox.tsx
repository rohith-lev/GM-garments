"use client";

import * as React from "react";
import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import { Check, Minus } from "lucide-react";

import { cn } from "@/lib/utils/cn";

export type CheckboxProps = React.ComponentProps<typeof CheckboxPrimitive.Root> & {
  label: string;
  description?: string;
  count?: number;
};

export function Checkbox({
  label,
  description,
  count,
  id,
  className,
  ...props
}: CheckboxProps) {
  const generatedId = React.useId();
  const checkboxId = id ?? generatedId;

  return (
    <div className="flex min-h-11 items-start gap-2.5">
      <CheckboxPrimitive.Root
        {...props}
        id={checkboxId}
        className={cn(
          "mt-0.5 grid size-5 shrink-0 place-items-center rounded-[3px] border border-line bg-surface transition-colors",
          "hover:border-gold data-[state=checked]:border-ink data-[state=checked]:bg-ink data-[state=indeterminate]:border-ink data-[state=indeterminate]:bg-ink",
          "disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
      >
        <CheckboxPrimitive.Indicator className="text-surface">
          {props.checked === "indeterminate" ? (
            <Minus aria-hidden="true" className="size-3.5" />
          ) : (
            <Check aria-hidden="true" className="size-3.5" />
          )}
        </CheckboxPrimitive.Indicator>
      </CheckboxPrimitive.Root>
      <label htmlFor={checkboxId} className="cursor-pointer select-none text-sm leading-5 text-ink">
        <span className="flex items-center gap-1.5">
          <span>{label}</span>
          {typeof count === "number" ? (
            <span className="text-xs text-muted">({count})</span>
          ) : null}
        </span>
        {description ? <span className="mt-0.5 block text-xs text-muted">{description}</span> : null}
      </label>
    </div>
  );
}

export const RadioGroup = RadioGroupPrimitive.Root;

export type RadioOption = {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
};

export function RadioCards({
  options,
  className,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Root> & {
  options: RadioOption[];
}) {
  return (
    <RadioGroupPrimitive.Root {...props} className={cn("grid gap-2", className)}>
      {options.map((option) => (
        <label
          key={option.value}
          className={cn(
            "flex min-h-11 cursor-pointer items-start gap-3 rounded-control border border-line bg-surface p-3 transition-colors",
            "hover:border-gold has-[[data-state=checked]]:border-ink has-[[data-state=checked]]:bg-primary-soft",
            option.disabled && "cursor-not-allowed opacity-50",
          )}
        >
          <RadioGroupPrimitive.Item
            value={option.value}
            disabled={option.disabled}
            className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border border-line bg-surface data-[state=checked]:border-ink"
          >
            <RadioGroupPrimitive.Indicator className="size-2.5 rounded-full bg-ink" />
          </RadioGroupPrimitive.Item>
          <span className="text-sm leading-5 text-ink">
            <span className="block font-medium">{option.label}</span>
            {option.description ? (
              <span className="mt-0.5 block text-xs text-muted">{option.description}</span>
            ) : null}
          </span>
        </label>
      ))}
    </RadioGroupPrimitive.Root>
  );
}
