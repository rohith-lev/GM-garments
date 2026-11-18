"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";

import { cn } from "@/lib/utils/cn";

type BaseDialogProps = {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  trigger?: React.ReactNode;
};

function DialogHeader({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="border-b border-line px-4 py-3.5 pr-12">
      <DialogPrimitive.Title className="text-base font-semibold text-ink">
        {title}
      </DialogPrimitive.Title>
      {description ? (
        <DialogPrimitive.Description className="mt-1 text-xs text-muted">
          {description}
        </DialogPrimitive.Description>
      ) : null}
    </div>
  );
}

function DialogClose() {
  return (
    <DialogPrimitive.Close
      aria-label="Close dialog"
      className="absolute right-2 top-2 grid size-11 place-items-center rounded-control text-muted transition-colors hover:bg-page hover:text-ink"
    >
      <X aria-hidden="true" className="size-5" />
    </DialogPrimitive.Close>
  );
}

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
  trigger,
}: BaseDialogProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      {trigger ? <DialogPrimitive.Trigger asChild>{trigger}</DialogPrimitive.Trigger> : null}
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="dialog-overlay" />
        <DialogPrimitive.Content
          className={cn(
            "dialog-panel dialog-fade fixed left-1/2 top-1/2 z-50 w-[calc(100%-24px)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-card",
            className,
          )}
        >
          <DialogHeader title={title} description={description} />
          <DialogClose />
          <div className="max-h-[70vh] overflow-y-auto p-4">{children}</div>
          {footer ? (
            <div className="flex justify-end gap-2 border-t border-line px-4 py-3">{footer}</div>
          ) : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function Drawer({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
  trigger,
  side = "right",
}: BaseDialogProps & { side?: "left" | "right" }) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      {trigger ? <DialogPrimitive.Trigger asChild>{trigger}</DialogPrimitive.Trigger> : null}
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="dialog-overlay" />
        <DialogPrimitive.Content
          className={cn(
            "dialog-panel fixed inset-y-0 z-50 flex w-[min(90vw,400px)] flex-col",
            side === "right" ? "dialog-slide-right right-0 border-l" : "dialog-slide-left left-0 border-r",
            className,
          )}
        >
          <DialogHeader title={title} description={description} />
          <DialogClose />
          <div className="flex-1 overflow-y-auto p-4">{children}</div>
          {footer ? (
            <div className="border-t border-line p-4">{footer}</div>
          ) : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function BottomSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
  trigger,
}: BaseDialogProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      {trigger ? <DialogPrimitive.Trigger asChild>{trigger}</DialogPrimitive.Trigger> : null}
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="dialog-overlay" />
        <DialogPrimitive.Content
          className={cn(
            "dialog-panel dialog-slide-bottom fixed inset-x-0 bottom-0 z-50 flex max-h-[90vh] flex-col rounded-t-card border-t",
            className,
          )}
        >
          <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line" aria-hidden="true" />
          <DialogHeader title={title} description={description} />
          <DialogClose />
          <div className="flex-1 overflow-y-auto p-4">{children}</div>
          {footer ? (
            <div className="border-t border-line p-4">{footer}</div>
          ) : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
