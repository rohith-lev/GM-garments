"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Search, ShoppingBag, User, Menu, X, ChevronDown, ArrowRight, Sparkles, Tag, Truck, Flame } from "lucide-react";

import { useCart } from "@/components/cart/cart-context";
import { formatPaise } from "@/lib/pricing/money";

type SuggestionItem = {
  id: string;
  name: string;
  slug: string;
  brandName: string | null;
  categoryName: string;
  categorySlug: string;
  minPricePaise: number;
  imageUrl: string;
};

type SessionUser = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  role: string;
};

export function StorefrontHeader() {
  const router = useRouter();
  const { totalQuantity, setIsCartOpen } = useCart();
  const [mounted, setMounted] = React.useState(false);

  const [query, setQuery] = React.useState("");
  const [suggestions, setSuggestions] = React.useState<SuggestionItem[]>([]);
  const [isSuggestOpen, setIsSuggestOpen] = React.useState(false);
  const [user, setUser] = React.useState<SessionUser | null>(null);
  const [isUserMenuOpen, setIsUserMenuOpen] = React.useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);

  const searchContainerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  // Check customer session
  React.useEffect(() => {
    fetch("/api/auth/session")
      .then((res) => res.json())
      .then((res) => {
        if (res.ok && res.data?.user) {
          setUser(res.data.user);
        }
      })
      .catch(() => {});
  }, []);

  // Debounced search suggestion query
  React.useEffect(() => {
    if (query.trim().length < 2) return;

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search/suggestions?q=${encodeURIComponent(query.trim())}`);
        const data = await res.json();
        if (data.ok && Array.isArray(data.data?.products)) {
          setSuggestions(data.data.products);
          setIsSuggestOpen(true);
        }
      } catch {
        // ignore search error
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [query]);

  // Click outside to close suggestion dropdown
  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsSuggestOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setQuery(val);
    if (val.trim().length < 2) {
      setSuggestions([]);
      setIsSuggestOpen(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      setIsSuggestOpen(false);
      router.push(`/products?q=${encodeURIComponent(query.trim())}`);
    }
  };

  const handleSignOut = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setUser(null);
      setIsUserMenuOpen(false);
      router.refresh();
    } catch {
      // ignore logout failure
    }
  };

  return (
    <>
      {/* Top Announcement Strip */}
      <div className="border-b border-[#232733] bg-[#0E0F14] py-1.5 text-xs text-[#C5CAD3]">
        <div className="container-page flex items-center justify-between text-[11px] font-medium">
          <div className="flex items-center gap-1.5 text-[#E2E5EB]">
            <Tag className="size-3.5 text-gold" />
            <span>Premium Quality &bull; Direct Tirupur Surplus</span>
          </div>
          <div className="flex items-center gap-1.5 text-[#E2E5EB]">
            <Truck className="size-3.5 text-gold" />
            <span>Free Express Delivery on orders above ₹999</span>
          </div>
        </div>
      </div>

      <header className="sticky top-0 z-40 bg-[#101116] border-b border-[#222631] shadow-[0_4px_20px_rgba(0,0,0,0.3)]">
        <div className="container-page flex h-16 md:h-20 items-center justify-between gap-3 md:gap-6">
          {/* Left: Mobile hamburger & Logo */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="grid size-9 place-items-center rounded-control text-white hover:bg-[#1C1F27] md:hidden"
              aria-label="Toggle mobile menu"
            >
              {isMobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>

            <Link href="/" className="flex items-center gap-2.5 md:gap-3.5 shrink-0 group" aria-label="GM Garments home">
              {/* Official Brand Crest with Gold Hanger & Emerald Draped Monogram */}
              <div className="relative size-10 sm:size-12 md:size-14 shrink-0 transition-transform group-hover:scale-105">
                <Image
                  src="/brand/gm-official-badge-cropped.png"
                  alt="GM Garments Official Crest"
                  width={64}
                  height={64}
                  priority
                  className="size-full object-contain drop-shadow-[0_2px_12px_rgba(245,158,11,0.4)]"
                />
              </div>

              {/* Brand Typography (Gold Serif & Emerald Subtitle) */}
              <div className="flex flex-col justify-center leading-none">
                <span className="font-serif text-base sm:text-lg md:text-xl font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-[#FDE68A] via-[#F59E0B] to-[#D97706] uppercase">
                  GM GARMENTS
                </span>
                <span className="mt-1 text-[8px] sm:text-[9px] md:text-[10px] font-bold tracking-widest text-[#10B981] uppercase flex items-center gap-1.5">
                  <span>Wholesale &amp; Retail</span>
                  <span className="text-[#A6ACB8]">•</span>
                  <span className="text-[#F59E0B]">Tirupur</span>
                </span>
              </div>
            </Link>
          </div>

        {/* Center: Rounded Pill Search Bar with Live Suggestions */}
        <div ref={searchContainerRef} className="relative flex-1 max-w-xl">
          <form onSubmit={handleSearchSubmit} className="relative flex w-full items-center">
            <input
              type="search"
              value={query}
              onChange={handleSearchChange}
              onFocus={() => {
                if (suggestions.length > 0) setIsSuggestOpen(true);
              }}
              placeholder="Search for clothing, footwear, yoga mats, bags & 1,000+ products..."
              className="w-full rounded-full border border-[#2D323F] bg-[#1A1D24] py-2.5 pl-5 pr-11 text-xs font-medium text-white placeholder:text-[#8E95A5] transition-all focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/30 md:text-sm"
            />
            <button
              type="submit"
              className="absolute right-2 grid size-8 place-items-center rounded-full text-gold hover:text-white hover:bg-[#252A35] transition-colors"
              aria-label="Submit search"
            >
              <Search className="size-4" />
            </button>
          </form>

          {/* Autocomplete Dropdown */}
          {isSuggestOpen && suggestions.length > 0 ? (
            <div className="absolute left-0 right-0 top-full mt-2 max-h-96 overflow-y-auto rounded-card border border-[#2B303D] bg-[#171920] p-2 shadow-2xl animate-in fade-in duration-150">
              <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#8E95A5]">
                Products &amp; Collections
              </div>
              <div className="divide-y divide-[#242833]">
                {suggestions.map((item) => (
                  <Link
                    key={item.id}
                    href={`/products/${item.slug}`}
                    onClick={() => setIsSuggestOpen(false)}
                    className="flex items-center gap-3 p-2 rounded-control hover:bg-[#222631] transition-colors"
                  >
                    <div className="relative size-12 shrink-0 overflow-hidden rounded-control border border-[#2B303D] bg-[#101116]">
                      <Image
                        src={item.imageUrl}
                        alt={item.name}
                        fill
                        className="object-contain p-0.5"
                        sizes="48px"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      {item.brandName ? (
                        <p className="text-[10px] font-bold uppercase tracking-wide text-gold">
                          {item.brandName}
                        </p>
                      ) : null}
                      <p className="truncate text-xs font-semibold text-white">{item.name}</p>
                      <p className="text-[11px] text-[#8E95A5] truncate">in {item.categoryName}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-xs font-bold text-gold">{formatPaise(item.minPricePaise)}</span>
                    </div>
                  </Link>
                ))}
              </div>
              <button
                type="button"
                onClick={handleSearchSubmit}
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-full bg-[#242833] py-2 text-xs font-bold text-white hover:bg-[#2D3342] transition-colors"
              >
                <span>See all results for &quot;{query}&quot;</span>
                <ArrowRight className="size-3.5" />
              </button>
            </div>
          ) : null}
        </div>

        {/* Right: User Account, Cart Trigger & Admin Link */}
        <div className="flex items-center gap-2 md:gap-4 shrink-0">
          {/* Prominent High-Visibility Special Offers CTA */}
          <Link
            href="/offers"
            className="relative hidden sm:inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 px-4 py-2 text-xs font-black text-[#101116] shadow-[0_0_18px_rgba(245,158,11,0.55)] hover:shadow-[0_0_26px_rgba(245,158,11,0.85)] hover:scale-105 active:scale-95 transition-all shrink-0"
          >
            <span className="relative flex size-2 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-600 opacity-75" />
              <span className="relative inline-flex rounded-full size-2 bg-red-600" />
            </span>
            <Flame className="size-4 fill-[#101116] text-[#101116] shrink-0" />
            <span className="tracking-wide uppercase font-extrabold text-[12px]">Offers &amp; Combos</span>
            <span className="rounded bg-[#101116] px-1.5 py-0.5 text-[9px] font-black text-amber-300 uppercase leading-none shadow-xs shrink-0">
              HOT
            </span>
          </Link>

          {/* User Account Button */}
          <div className="relative">
            {user ? (
              <button
                type="button"
                onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-xs font-bold text-white hover:bg-[#1C1F27] transition-colors"
              >
                <User className="size-4 text-gold" />
                <span className="max-w-[120px] truncate hidden md:inline">
                  {user.phone || user.name || "Account"}
                </span>
                <ChevronDown className="size-3 text-[#8E95A5]" />
              </button>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-bold text-charcoal shadow-sm hover:bg-primary-dark transition-all"
              >
                <User className="size-3.5 text-charcoal" />
                <span>Login</span>
              </Link>
            )}

            {/* User Dropdown */}
            {isUserMenuOpen && user ? (
              <div className="absolute right-0 top-full mt-2 w-48 rounded-card border border-[#2B303D] bg-[#171920] p-1.5 shadow-xl animate-in fade-in duration-150">
                <div className="border-b border-[#242833] px-3 py-2 text-xs">
                  <p className="font-bold text-white">{user.name || "Customer"}</p>
                  <p className="text-[11px] text-[#8E95A5] truncate">{user.phone || user.email}</p>
                </div>
                <div className="py-1">
                  <Link
                    href="/account"
                    onClick={() => setIsUserMenuOpen(false)}
                    className="block rounded-control px-3 py-1.5 text-xs font-medium text-white hover:bg-[#222631]"
                  >
                    My Profile
                  </Link>
                  <Link
                    href="/account"
                    onClick={() => setIsUserMenuOpen(false)}
                    className="block rounded-control px-3 py-1.5 text-xs font-medium text-white hover:bg-[#222631]"
                  >
                    Orders &amp; History
                  </Link>
                </div>
                <div className="border-t border-[#242833] pt-1">
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="flex w-full items-center rounded-control px-3 py-1.5 text-left text-xs font-semibold text-red-400 hover:bg-red-950/40"
                  >
                    Sign out
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          {/* Cart Trigger with Pill and Golden Badge */}
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="relative flex items-center gap-2 rounded-full px-3 py-2 text-xs font-bold text-white hover:bg-[#1C1F27] transition-colors"
            aria-label="View shopping cart"
          >
            <div className="relative">
              <ShoppingBag className="size-5 text-white" />
              {mounted && totalQuantity > 0 ? (
                <span className="absolute -right-2 -top-2 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-black text-[#101116] shadow-sm">
                  {totalQuantity > 99 ? "99+" : totalQuantity}
                </span>
              ) : (
                <span className="absolute -right-2 -top-2 flex size-4 items-center justify-center rounded-full bg-gold-soft/30 text-[9px] font-bold text-gold">
                  0
                </span>
              )}
            </div>
            <span className="hidden md:inline font-bold">Cart</span>
          </button>

          {/* Admin Portal Shortcut */}
          <Link
            href="/admin"
            className="hidden items-center gap-1 rounded-full px-2 py-1.5 text-xs font-medium text-[#A6ACB8] hover:text-white hover:bg-[#1C1F27] transition-colors md:flex"
          >
            <span>Admin</span>
            <ChevronDown className="size-3" />
          </Link>
        </div>
      </div>
    </header>

      {/* Mobile Drawer */}
      {isMobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full w-4/5 max-w-xs flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-line bg-cream p-4 text-charcoal">
              <div className="flex items-center gap-2">
                <Image
                  src="/brand/gm-symbol-light-bg.png"
                  alt="GM"
                  width={48}
                  height={24}
                  className="h-6 w-auto object-contain"
                />
                <div>
                  <span className="block text-xs font-black uppercase tracking-wider text-charcoal">
                    GM GARMENTS
                  </span>
                  <span className="block text-[8px] font-bold text-gold-dark">
                    Surplus Garments · Tirupur
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(false)}
                className="grid size-8 place-items-center rounded-full text-charcoal hover:bg-gold-soft"
              >
                <X className="size-5" />
              </button>
            </div>
            <nav className="mt-2 flex-1 space-y-1.5 overflow-y-auto p-4">
              <Link
                href="/products?category=men"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block rounded-control p-2.5 text-sm font-bold text-ink hover:bg-page"
              >
                Men&apos;s Fashion
              </Link>
              <Link
                href="/products?category=women"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block rounded-control p-2.5 text-sm font-bold text-ink hover:bg-page"
              >
                Women&apos;s Fashion
              </Link>
              <Link
                href="/products?category=activewear-fitness"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block rounded-control p-2.5 text-sm font-bold text-ink hover:bg-page"
              >
                Activewear &amp; Fitness
              </Link>
              <Link
                href="/products?category=yoga-mats-props"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block rounded-control p-2.5 text-sm font-bold text-ink hover:bg-page"
              >
                ZenFlex Yoga Mats &amp; Props
              </Link>
              <Link
                href="/products?category=footwear"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block rounded-control p-2.5 text-sm font-bold text-ink hover:bg-page"
              >
                Footwear &amp; Shoes
              </Link>
              <Link
                href="/products?category=bags-luggage"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block rounded-control p-2.5 text-sm font-bold text-ink hover:bg-page"
              >
                Bags &amp; Backpacks
              </Link>
              <div className="border-t border-line pt-3 mt-4 space-y-1">
                <Link
                  href="/offers"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex items-center gap-2 rounded-control bg-gold/15 p-2.5 text-sm font-bold text-gold-dark hover:bg-gold-soft"
                >
                  <Flame className="size-4 text-gold" />
                  <span>Special Offers &amp; Combos</span>
                  <span className="rounded bg-gold px-1.5 py-0.5 text-[9px] font-black text-charcoal">
                    HOT
                  </span>
                </Link>
              </div>
            </nav>
            <div className="border-t border-line pt-4">
              <Link
                href="/login"
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex w-full items-center justify-center rounded-full bg-gold py-2.5 text-xs font-bold text-charcoal shadow-sm hover:bg-gold-dark"
              >
                {user ? "View Account" : "Login with OTP"}
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
