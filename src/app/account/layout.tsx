import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { Store, User } from "lucide-react";

import { ClientRedirect } from "@/components/auth/client-redirect";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { getCustomerSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "My Account – GM Garments",
};

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const session = await getCustomerSession();
  if (!session) return <ClientRedirect to="/login?next=/account" />;

  const displayName = session.user.name || session.user.phone || "Customer";

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col font-sans text-[#1F232D]">
      {/* ─── Premium Light Header ─────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E5E7EB] shadow-xs">
        <div className="container-page flex h-16 sm:h-18 items-center justify-between gap-4">
          {/* Official Brand Logo Lockup */}
          <Link
            href="/"
            className="flex items-center gap-2.5 sm:gap-3.5 shrink-0 group focus:outline-hidden"
            aria-label="GM Garments home"
          >
            {/* High-Resolution Crest Emblem with Gold Hanger & Emerald Monogram */}
            <div className="relative size-11 sm:size-13 shrink-0 overflow-hidden rounded-lg bg-midnight p-1 transition-transform duration-200 group-hover:scale-105">
              <Image
                src="/brand/gm-logo-transparent.png"
                alt="GM Garments Brand Logo"
                width={56}
                height={56}
                priority
                className="size-full object-contain"
              />
            </div>

            {/* Typography */}
            <div className="flex flex-col justify-center leading-none">
              <span className="font-serif text-lg sm:text-xl md:text-2xl font-black tracking-wide text-[#111827] group-hover:text-lime-dark transition-colors uppercase">
                GM GARMENTS
              </span>
              <span className="mt-0.5 text-[9px] sm:text-[10px] font-bold tracking-widest text-[#059669] uppercase flex items-center gap-1.5">
                <span>Wholesale &amp; Retail</span>
                <span className="text-[#D1D5DB]">•</span>
                <span className="text-[#D97706]">Tirupur</span>
              </span>
            </div>
          </Link>

          {/* Right Navigation Controls */}
          <nav aria-label="Account navigation" className="flex items-center gap-2 sm:gap-3">
            {/* User Phone/Name Pill */}
            <div className="hidden md:flex items-center gap-1.5 rounded-full bg-[#F3F4F6] border border-[#E5E7EB] px-3 py-1.5 text-xs font-semibold text-[#4B5563]">
              <User className="size-3.5 text-lime-dark" />
              <span className="truncate max-w-[140px]">{displayName}</span>
            </div>

            {/* Store link - desktop only */}
            <Link
              href="/"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#D1D5DB] bg-white px-3.5 py-1.5 text-xs font-bold text-[#374151] hover:bg-[#F9FAFB] hover:border-lime-dark hover:text-lime-dark transition-all shadow-2xs"
            >
              <Store className="size-3.5 text-lime-dark shrink-0" />
              <span>Back to Store</span>
            </Link>

            {/* Sign Out */}
            <SignOutButton
              redirectTo="/"
              label="Sign out"
            />
          </nav>
        </div>

        {/* Subtle Brand Golden Accent Shimmer */}
        <div className="h-0.5 w-full bg-gradient-to-r from-transparent via-[#F59E0B]/50 to-transparent" />
      </header>

      {/* ─── Page Content ─────────────────────────────────────────────────── */}
      <div className="flex-1 container-page py-6 md:py-10">
        <main id="main-content">{children}</main>
      </div>

      {/* ─── Light Footer Strip ───────────────────────────────────────────── */}
      <footer className="border-t border-[#E5E7EB] bg-white py-5 mt-auto">
        <div className="container-page flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#6B7280]">
          <p>© {new Date().getFullYear()} GM Garments, Tirupur. Direct Manufacturer Surplus &amp; Wholesale.</p>
          <div className="flex items-center gap-4 font-medium">
            <Link href="/" className="hover:text-lime-dark transition-colors">Storefront</Link>
            <Link href="/products" className="hover:text-lime-dark transition-colors">All Products</Link>
            <Link href="/offers" className="hover:text-lime-dark transition-colors">Offers &amp; Combos</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
