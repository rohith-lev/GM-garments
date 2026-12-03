"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, LayoutGrid, Flame, User, ShoppingBag } from "lucide-react";
import { useCart } from "@/components/cart/cart-context";
import { cn } from "@/lib/utils/cn";

export function MobileBottomNav() {
  const pathname = usePathname();
  const { totalQuantity, setIsCartOpen } = useCart();

  // Hide on admin routes, checkout, or product detail pages where the product action bar is active
  const isProductDetail = pathname.startsWith("/products/") && pathname.length > "/products/".length;
  if (pathname.startsWith("/admin") || pathname.startsWith("/checkout") || isProductDetail) {
    return null;
  }

  const isHome = pathname === "/";
  const isCategories = pathname.startsWith("/products") || pathname.startsWith("/category");
  const isOffers = pathname.startsWith("/offers");
  const isAccount = pathname.startsWith("/account");

  return (
    <nav
      aria-label="Mobile Navigation"
      className="fixed bottom-0 left-0 right-0 z-40 block md:hidden bg-white/98 backdrop-blur-md border-t border-[#E5E7EB] shadow-[0_-4px_16px_rgba(0,0,0,0.08)] pt-1.5 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))]"
    >
      <div className="grid grid-cols-5 items-center">
        {/* 1. Home */}
        <Link
          href="/"
          className={cn(
            "flex flex-col items-center justify-center gap-1 py-1 text-center transition-colors select-none",
            isHome ? "text-lime-dark font-bold" : "text-muted hover:text-ink"
          )}
        >
          <Home className={cn("size-5 transition-transform", isHome && "scale-110 text-lime-dark")} />
          <span className="text-[10px] font-semibold tracking-tight leading-none">Home</span>
        </Link>

        {/* 2. Products */}
        <Link
          href="/products"
          className={cn(
            "flex flex-col items-center justify-center gap-1 py-1 text-center transition-colors select-none",
            isCategories ? "text-lime-dark font-bold" : "text-muted hover:text-ink"
          )}
        >
          <LayoutGrid className={cn("size-5 transition-transform", isCategories && "scale-110 text-lime-dark")} />
          <span className="text-[10px] font-semibold tracking-tight leading-none">Products</span>
        </Link>

        {/* 3. Top Deals / Combos */}
        <Link
          href="/offers"
          className={cn(
            "relative flex flex-col items-center justify-center gap-1 py-1 text-center transition-colors select-none",
            isOffers ? "text-lime-dark font-bold" : "text-muted hover:text-ink"
          )}
        >
          <div className="relative">
            <Flame className={cn("size-5 transition-transform", isOffers ? "scale-110 text-lime-dark" : "text-rose-500")} />
            <span className="absolute -top-1 -right-2 rounded-full bg-rose-500 px-1 text-[8px] font-black text-white leading-tight">
              HOT
            </span>
          </div>
          <span className="text-[10px] font-semibold tracking-tight leading-none">Offers</span>
        </Link>

        {/* 4. Account */}
        <Link
          href="/account"
          className={cn(
            "flex flex-col items-center justify-center gap-1 py-1 text-center transition-colors select-none",
            isAccount ? "text-lime-dark font-bold" : "text-muted hover:text-ink"
          )}
        >
          <User className={cn("size-5 transition-transform", isAccount && "scale-110 text-lime-dark")} />
          <span className="text-[10px] font-semibold tracking-tight leading-none">Account</span>
        </Link>

        {/* 5. Cart */}
        <button
          type="button"
          onClick={() => setIsCartOpen(true)}
          className="relative flex min-h-[44px] w-full flex-col items-center justify-center gap-1 py-1 text-center text-muted hover:text-ink active:text-lime-dark cursor-pointer select-none touch-manipulation"
          aria-label="Open Cart"
        >
          <div className="relative">
            <ShoppingBag className="size-5" />
            {totalQuantity > 0 ? (
              <span className="absolute -top-1.5 -right-2.5 flex size-4 items-center justify-center rounded-full bg-lime text-[9px] font-black text-ink shadow-xs animate-in zoom-in-50">
                {totalQuantity > 99 ? "99+" : totalQuantity}
              </span>
            ) : null}
          </div>
          <span className="text-[10px] font-semibold tracking-tight leading-none">Cart</span>
        </button>
      </div>
    </nav>
  );
}

