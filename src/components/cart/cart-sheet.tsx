"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { ShoppingBag, X, Trash2, ArrowRight, ShieldCheck } from "lucide-react";

import { useCart } from "@/components/cart/cart-context";
import { formatPaise } from "@/lib/pricing/money";
import { cn } from "@/lib/utils/cn";

export function CartSheet() {
  const { items, totalQuantity, subtotalPaise, gstPaise, savingsPaise, updateQuantity, removeItem, isCartOpen, setIsCartOpen } = useCart();

  // Close on Escape key
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isCartOpen) setIsCartOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isCartOpen, setIsCartOpen]);

  if (!isCartOpen) return null;

  const FREE_SHIPPING_THRESHOLD = 99900;
  const isFreeShipping = subtotalPaise >= FREE_SHIPPING_THRESHOLD;
  const shippingPaise = items.length === 0 || isFreeShipping ? 0 : 4900;
  const freeShippingDiff = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotalPaise);
  const progressPercent = Math.min(100, Math.round((subtotalPaise / FREE_SHIPPING_THRESHOLD) * 100));

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 transition-opacity animate-in fade-in"
        onClick={() => setIsCartOpen(false)}
        aria-hidden="true"
      />

      {/* Drawer */}
      <div className="relative z-10 flex h-full w-full max-w-md flex-col bg-surface shadow-2xl animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="flex h-16 items-center justify-between border-b border-line px-5">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="size-5 text-gold-dark" />
            <h2 className="text-base font-bold text-ink">
              My Shopping Bag ({totalQuantity} {totalQuantity === 1 ? "item" : "items"})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            className="grid size-9 place-items-center rounded-control hover:bg-page"
            aria-label="Close shopping bag"
          >
            <X className="size-5 text-muted hover:text-ink" />
          </button>
        </div>

        {/* Free Shipping Meter */}
        <div className="border-b border-line bg-page px-5 py-3">
          <div className="flex items-center justify-between text-xs font-semibold">
            {isFreeShipping ? (
              <span className="text-success font-bold">🎉 You qualify for FREE Delivery!</span>
            ) : (
              <span className="text-ink">
                Add <span className="font-bold text-gold-dark">{formatPaise(freeShippingDiff)}</span> more for FREE Delivery
              </span>
            )}
            <span className="text-muted">{progressPercent}%</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-line">
            <div
              className={cn("h-full transition-all duration-300", isFreeShipping ? "bg-success" : "bg-gold")}
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Items list */}
        <div className="flex-1 overflow-y-auto px-5 py-4 divide-y divide-line">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <ShoppingBag className="size-12 text-muted/50" />
              <p className="mt-3 text-base font-bold text-ink">Your bag is empty</p>
              <p className="mt-1 text-xs text-muted">Explore our 1,000+ products and deals</p>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                className="mt-5 rounded-control bg-primary px-5 py-2.5 text-xs font-bold text-ink hover:bg-primary/90"
              >
                Start Shopping
              </button>
            </div>
          ) : (
            items.map((item) => (
              <div key={item.id} className="flex gap-3 py-4 first:pt-0 last:pb-0">
                <div className="relative size-20 shrink-0 overflow-hidden rounded-control border border-line bg-page">
                  <Image
                    src={item.imageUrl}
                    alt={item.name}
                    fill
                    className="object-contain p-1"
                    sizes="80px"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between">
                  <div>
                    {item.brandName ? (
                      <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                        {item.brandName}
                      </p>
                    ) : null}
                    <h3 className="line-clamp-1 text-xs font-semibold text-ink">{item.name}</h3>
                    <div className="mt-0.5 flex flex-wrap gap-2 text-[11px] text-muted">
                      {item.size ? <span>Size: <strong className="text-ink">{item.size}</strong></span> : null}
                      {item.colorName ? <span>Color: <strong className="text-ink">{item.colorName}</strong></span> : null}
                    </div>
                  </div>

                  <div className="mt-2 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-ink">{formatPaise(item.pricePaise)}</span>
                      {item.mrpPaise > item.pricePaise ? (
                        <span className="text-xs text-muted line-through">{formatPaise(item.mrpPaise)}</span>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <div className="flex items-center rounded-control border border-line bg-page">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          className="grid size-7 place-items-center text-xs font-bold text-ink hover:bg-surface"
                          aria-label="Decrease quantity"
                        >
                          -
                        </button>
                        <span className="w-6 text-center text-xs font-bold text-ink">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          className="grid size-7 place-items-center text-xs font-bold text-ink hover:bg-surface disabled:opacity-40 disabled:cursor-not-allowed"
                          disabled={item.quantity >= item.maxStock}
                          title={item.quantity >= item.maxStock ? "Maximum available stock reached" : "Increase quantity"}
                          aria-label="Increase quantity"
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="grid size-7 place-items-center text-muted hover:text-danger"
                        aria-label="Remove item"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {items.length > 0 ? (
          <div className="border-t border-line bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            {savingsPaise > 0 ? (
              <div className="mb-3.5 flex items-center justify-center gap-1.5 rounded-lg bg-[#E8F8EE] border border-[#BBF7D0] px-3.5 py-2 text-center text-xs font-bold text-[#0A8738] shadow-xs">
                <span>🎉</span>
                <span>You&apos;ll save {formatPaise(savingsPaise)} on this order</span>
              </div>
            ) : null}

            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-muted">
                <span>Total Items</span>
                <span>{totalQuantity}</span>
              </div>
              {savingsPaise > 0 ? (
                <div className="flex justify-between text-success font-semibold">
                  <span>Bag Savings</span>
                  <span>- {formatPaise(savingsPaise)}</span>
                </div>
              ) : null}
              <div className="flex justify-between text-muted">
                <span>Estimated Delivery</span>
                <span className={cn(isFreeShipping ? "text-success font-semibold" : "text-ink")}>
                  {isFreeShipping ? "FREE" : "₹49"}
                </span>
              </div>
              <div className="flex justify-between text-muted">
                <span>Subtotal (Excl. GST)</span>
                <span>{formatPaise(subtotalPaise)}</span>
              </div>
              <div className="flex justify-between text-muted">
                <span>GST (Tax)</span>
                <span>+ {formatPaise(gstPaise)}</span>
              </div>
              <div className="flex justify-between border-t border-line pt-2 text-sm font-bold text-ink">
                <span>Estimated Total (Incl. GST)</span>
                <span>{formatPaise(subtotalPaise + gstPaise + shippingPaise)}</span>
              </div>
            </div>

            <Link
              href="/checkout"
              onClick={() => setIsCartOpen(false)}
              className="mt-4 flex w-full min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-bold text-charcoal shadow-sm transition-all hover:bg-primary-dark active:scale-[0.99]"
            >
              PROCEED TO BUY ({totalQuantity} ITEMS)
              <ArrowRight className="size-4" />
            </Link>

            <div className="mt-2.5 flex items-center justify-center gap-1.5 text-[11px] text-muted">
              <ShieldCheck className="size-3.5 text-success" />
              <span>100% Safe and Secure Online Checkout</span>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

