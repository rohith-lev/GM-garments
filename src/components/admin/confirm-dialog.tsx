"use client";

import * as React from "react";
import { AlertTriangle } from "lucide-react";

export function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  isDestructive = true,
  isLoading = false,
  onConfirm,
  onCancel,
}: {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isDestructive?: boolean;
  isLoading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
      <div className="w-full max-w-md rounded border border-line bg-surface p-6 shadow-xl">
        <div className="flex items-start gap-3">
          {isDestructive ? (
            <div className="grid size-10 shrink-0 place-items-center rounded bg-red-100 text-red-600">
              <AlertTriangle className="size-5" />
            </div>
          ) : null}
          <div>
            <h3 className="text-base font-bold text-ink">{title}</h3>
            <p className="mt-1 text-sm text-muted">{message}</p>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="min-h-9 px-4 rounded border border-line bg-surface text-xs font-semibold text-ink hover:bg-page transition-colors disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className={`min-h-9 px-4 rounded text-xs font-semibold transition-colors disabled:opacity-50 ${
              isDestructive
                ? "bg-red-600 text-white hover:bg-red-700"
                : "bg-gold text-charcoal hover:bg-gold-dark"
            }`}
          >
            {isLoading ? "Processing..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

