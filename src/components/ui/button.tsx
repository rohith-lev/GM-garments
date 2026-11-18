import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils/cn";

type ButtonVariant = "primary" | "dark" | "outline" | "ghost" | "icon" | "danger";
type ButtonSize = "sm" | "md" | "lg";

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "border border-primary bg-primary text-ink hover:bg-primary/90 active:bg-gold",
  dark: "border border-ink bg-ink text-surface hover:bg-ink/90 active:bg-ink",
  outline:
    "border border-line bg-surface text-ink hover:border-gold hover:bg-primary-soft/40 active:bg-primary-soft",
  ghost:
    "border border-transparent bg-transparent text-ink hover:bg-page active:bg-primary-soft/60",
  icon:
    "border border-line bg-surface text-ink hover:border-gold hover:bg-primary-soft/40 active:bg-primary-soft",
  danger:
    "border border-danger bg-danger text-surface hover:bg-danger/90 active:bg-danger",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "min-h-11 px-3 text-xs",
  md: "min-h-11 px-4 text-sm",
  lg: "min-h-12 px-6 text-base",
};

export type ButtonProps = React.ComponentProps<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  asChild?: boolean;
  iconOnly?: boolean;
};

export function buttonVariants({
  variant = "primary",
  size = "md",
  iconOnly = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  iconOnly?: boolean;
  className?: string;
} = {}) {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-control font-semibold transition-colors duration-150 ease-out",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-dark",
    "disabled:cursor-not-allowed disabled:opacity-50 disabled:pointer-events-none",
    "active:scale-[0.98] motion-reduce:active:scale-100",
    iconOnly && "aspect-square px-0",
    variantClasses[variant],
    sizeClasses[size],
    className,
  );
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  asChild = false,
  iconOnly = false,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  const isDisabled = disabled || loading;

  return (
    <Comp
      {...props}
      aria-busy={loading || undefined}
      data-loading={loading || undefined}
      className={buttonVariants({ variant, size, iconOnly, className })}
      {...(!asChild ? { disabled: isDisabled } : {})}
    >
      {loading ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : null}
      {children}
    </Comp>
  );
}
