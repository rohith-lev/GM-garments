import Link from "next/link";
import { ArrowRight, Footprints, Gem, Shirt, ShoppingBag, Sparkles } from "lucide-react";

import { isDesignSystemEnabled } from "@/lib/env";

const categories = [
  { label: "Clothing", icon: Shirt },
  { label: "Footwear", icon: Footprints },
  { label: "Bags", icon: ShoppingBag },
  { label: "Accessories", icon: Gem },
  { label: "Wellness", icon: Sparkles },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-page">
      <header className="on-dark bg-ink">
        <div className="container-page flex h-14 items-center justify-between md:h-16">
          <Link href="/" className="inline-flex min-h-11 items-center gap-2.5" aria-label="GM Garments home">
            <span className="grid size-8 place-items-center rounded-control border border-gold text-xs font-bold text-white">
              GM
            </span>
            <span className="hidden text-sm font-bold text-white sm:block">GM Garments</span>
          </Link>
          <nav aria-label="Primary" className="flex items-center gap-1">
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center rounded-control px-3 text-xs font-semibold text-white hover:text-gold"
            >
              Login
            </Link>
            <Link
              href="/admin/login"
              className="inline-flex min-h-11 items-center rounded-control px-3 text-xs font-semibold text-white hover:text-gold"
            >
              Admin
            </Link>
            {isDesignSystemEnabled ? (
              <Link
                href="/design-system"
                className="inline-flex min-h-11 items-center rounded-control border border-gold/60 px-3 text-xs font-semibold text-primary hover:bg-white/5"
              >
                Design system
              </Link>
            ) : null}
          </nav>
        </div>
      </header>

      <main id="main-content">
        <section className="border-b border-line bg-surface">
          <div className="container-page grid gap-8 py-10 md:grid-cols-[1.1fr_0.9fr] md:items-center md:py-16">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-gold/50 bg-primary-soft px-3 py-1 text-xs font-semibold text-ink">
                <span className="size-1.5 rounded-full bg-gold" aria-hidden="true" />
                GM Garments online store
              </p>
              <h1 className="mt-4 max-w-xl text-3xl font-bold tracking-tight text-ink md:text-[2.5rem] md:leading-[3rem]">
                Everything you wear, carry and live in.
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-muted md:text-base">
                A considered collection of clothing, footwear, bags, accessories and wellness
                essentials. Our new storefront is being prepared for launch.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/login"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-control border border-primary bg-primary px-5 text-sm font-semibold text-ink transition-colors hover:bg-primary/90"
                >
                  Create or access your account
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
                <Link
                  href="/contact"
                  className="inline-flex min-h-11 items-center justify-center rounded-control border border-line bg-surface px-5 text-sm font-semibold text-ink transition-colors hover:border-gold"
                >
                  Contact the store
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3" aria-label="Product categories">
              {categories.map(({ label, icon: Icon }, index) => (
                <div
                  key={label}
                  className={
                    index === 0
                      ? "col-span-2 flex min-h-28 flex-col justify-between rounded-card border border-line bg-page p-4"
                      : "flex min-h-28 flex-col justify-between rounded-card border border-line bg-page p-4"
                  }
                >
                  <span className="grid size-10 place-items-center rounded-full border border-gold/40 bg-surface text-gold-dark">
                    <Icon aria-hidden="true" className="size-4" />
                  </span>
                  <span className="flex items-end justify-between gap-2">
                    <span className="text-sm font-semibold text-ink">{label}</span>
                    <ArrowRight aria-hidden="true" className="size-4 text-muted" />
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="container-page py-8">
          <div className="rounded-card border border-line bg-surface p-5 md:p-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-ink">Storefront foundation in place</h2>
                <p className="mt-1 max-w-2xl text-sm leading-6 text-muted">
                  Design tokens, accessible UI primitives, database schema, customer OTP login and
                  role-based admin access are ready. Product discovery and ordering arrive in the
                  next phases.
                </p>
              </div>
              {isDesignSystemEnabled ? (
                <Link
                  href="/design-system"
                  className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-control border border-ink bg-ink px-5 text-sm font-semibold text-white transition-colors hover:bg-ink/90"
                >
                  Open component catalogue
                </Link>
              ) : null}
            </div>
          </div>
        </section>
      </main>

      <footer className="on-dark mt-8 border-t border-gold/20 bg-ink">
        <div className="container-page flex flex-col gap-2 py-6 text-xs text-white/70 md:flex-row md:items-center md:justify-between">
          <p>GM Garments</p>
          <p>Online payments only. Secure checkout via Razorpay.</p>
        </div>
      </footer>
    </div>
  );
}
