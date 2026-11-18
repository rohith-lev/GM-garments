"use client";

import * as React from "react";

import { cn } from "@/lib/utils/cn";

type FieldProps = {
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
};

function FieldLabel({
  htmlFor,
  label,
  optional,
}: {
  htmlFor: string;
  label: string;
  optional?: boolean;
}) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-semibold text-ink">
      {label}
      {optional ? <span className="ml-1 font-normal text-muted">(optional)</span> : null}
    </label>
  );
}

function FieldMessages({
  id,
  error,
  hint,
}: {
  id: string;
  error?: string;
  hint?: string;
}) {
  if (error) {
    return (
      <p id={id} className="mt-1.5 text-xs font-medium text-danger" role="alert">
        {error}
      </p>
    );
  }
  if (hint) {
    return (
      <p id={id} className="mt-1.5 text-xs text-muted">
        {hint}
      </p>
    );
  }
  return null;
}

const controlClasses =
  "block w-full rounded-control border border-line bg-surface px-3 py-2.5 text-ink placeholder:text-muted/80 transition-colors duration-150 hover:border-gold/70 focus:border-gold disabled:cursor-not-allowed disabled:bg-page disabled:text-muted";

export type InputProps = React.ComponentProps<"input"> & FieldProps;

export function Input({
  label,
  hint,
  error,
  optional,
  id,
  className,
  "aria-describedby": ariaDescribedBy,
  ...props
}: InputProps) {
  const generatedId = React.useId();
  const inputId = id ?? generatedId;
  const messageId = `${inputId}-message`;
  const describedBy = [ariaDescribedBy, error || hint ? messageId : null]
    .filter(Boolean)
    .join(" ") || undefined;

  return (
    <div className="w-full">
      <FieldLabel htmlFor={inputId} label={label} optional={optional} />
      <input
        {...props}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(controlClasses, error && "border-danger", className)}
      />
      <FieldMessages id={messageId} error={error} hint={hint} />
    </div>
  );
}

export type TextareaProps = React.ComponentProps<"textarea"> & FieldProps;

export function Textarea({
  label,
  hint,
  error,
  optional,
  id,
  className,
  ...props
}: TextareaProps) {
  const generatedId = React.useId();
  const inputId = id ?? generatedId;
  const messageId = `${inputId}-message`;

  return (
    <div className="w-full">
      <FieldLabel htmlFor={inputId} label={label} optional={optional} />
      <textarea
        {...props}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? messageId : undefined}
        className={cn(controlClasses, "min-h-28 resize-y", error && "border-danger", className)}
      />
      <FieldMessages id={messageId} error={error} hint={hint} />
    </div>
  );
}

export type SelectProps = React.ComponentProps<"select"> &
  FieldProps & {
    children: React.ReactNode;
  };

export function Select({
  label,
  hint,
  error,
  optional,
  id,
  className,
  children,
  ...props
}: SelectProps) {
  const generatedId = React.useId();
  const inputId = id ?? generatedId;
  const messageId = `${inputId}-message`;

  return (
    <div className="w-full">
      <FieldLabel htmlFor={inputId} label={label} optional={optional} />
      <select
        {...props}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? messageId : undefined}
        className={cn(controlClasses, "appearance-none pr-9", error && "border-danger", className)}
      >
        {children}
      </select>
      <FieldMessages id={messageId} error={error} hint={hint} />
    </div>
  );
}
