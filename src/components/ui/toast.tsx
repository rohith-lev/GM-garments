"use client";

import * as React from "react";
import * as ToastPrimitive from "@radix-ui/react-toast";
import { CircleAlert, CircleCheck, Info, X } from "lucide-react";

import { cn } from "@/lib/utils/cn";

type ToastVariant = "success" | "error" | "info";

type ToastInput = {
  title: string;
  description?: string;
  variant?: ToastVariant;
  duration?: number;
};

type ToastItem = ToastInput & { id: string };

type ToastContextValue = {
  toast: (input: ToastInput) => void;
};

const ToastContext = React.createContext<ToastContextValue | null>(null);

const icons = {
  success: CircleCheck,
  error: CircleAlert,
  info: Info,
};

const iconClasses: Record<ToastVariant, string> = {
  success: "text-success-text",
  error: "text-danger",
  info: "text-gold-dark",
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<ToastItem[]>([]);

  const remove = React.useCallback((id: string) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const toast = React.useCallback((input: ToastInput) => {
    const id = crypto.randomUUID();
    setItems((current) => [...current.slice(-3), { ...input, id }]);
  }, []);

  const value = React.useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      <ToastPrimitive.Provider swipeDirection="right">
        {children}
        {items.map((item) => {
          const variant = item.variant ?? "info";
          const Icon = icons[variant];
          return (
            <ToastPrimitive.Root
              key={item.id}
              duration={item.duration ?? 4500}
              onOpenChange={(open) => {
                if (!open) remove(item.id);
              }}
              className={cn(
                "pointer-events-auto flex w-full items-start gap-3 rounded-card border border-line bg-surface p-3 shadow-overlay",
                "data-[state=open]:animate-[dialog-fade-in_200ms_ease-out]",
              )}
            >
              <Icon aria-hidden="true" className={cn("mt-0.5 size-5 shrink-0", iconClasses[variant])} />
              <div className="min-w-0 flex-1">
                <ToastPrimitive.Title className="text-sm font-semibold text-ink">
                  {item.title}
                </ToastPrimitive.Title>
                {item.description ? (
                  <ToastPrimitive.Description className="mt-0.5 text-xs text-muted">
                    {item.description}
                  </ToastPrimitive.Description>
                ) : null}
              </div>
              <ToastPrimitive.Close
                aria-label="Dismiss notification"
                className="grid size-8 shrink-0 place-items-center rounded-control text-muted hover:bg-page hover:text-ink"
              >
                <X aria-hidden="true" className="size-4" />
              </ToastPrimitive.Close>
            </ToastPrimitive.Root>
          );
        })}
        <ToastPrimitive.Viewport className="pointer-events-none fixed inset-x-3 bottom-3 z-[70] flex max-w-sm flex-col gap-2 sm:left-auto sm:right-4 sm:w-[380px]" />
      </ToastPrimitive.Provider>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = React.useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used inside ToastProvider.");
  }
  return context;
}
