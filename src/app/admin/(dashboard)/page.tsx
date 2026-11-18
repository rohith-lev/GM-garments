import type { Metadata } from "next";
import Link from "next/link";
import {
  BadgeCheck,
  Database,
  KeyRound,
  LayoutDashboard,
  Palette,
  ShieldCheck,
  Users,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { getAdminSession } from "@/lib/auth/session";
import { isDesignSystemEnabled } from "@/lib/env";

export const metadata: Metadata = {
  title: "Dashboard",
};

const foundations = [
  { label: "Database schema", description: "39 models migrated and validated", icon: Database },
  { label: "Customer OTP auth", description: "Hashed codes, sessions and rate limits", icon: KeyRound },
  { label: "Role-based access", description: "Owner, manager and staff permission matrix", icon: Users },
  { label: "Security baseline", description: "Origin checks, hashed sessions and audit trail", icon: ShieldCheck },
  { label: "Design system", description: "Tokens and accessible UI primitives", icon: Palette },
];

export default async function AdminDashboardPage() {
  const session = await getAdminSession();
  if (!session) return null;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Overview</p>
        <h1 className="mt-1 text-2xl font-bold text-ink">
          Welcome{session.user.name ? `, ${session.user.name}` : ""}
        </h1>
        <p className="mt-1 text-sm text-muted">
          This is the foundation build. Catalog management, orders and offer controls arrive in the
          next phases.
        </p>
      </div>

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Store status">
        {[
          { label: "Orders today", value: "—", note: "Phase 6" },
          { label: "Payments captured", value: "—", note: "Phase 6" },
          { label: "Low stock products", value: "—", note: "Phase 7" },
          { label: "Active offers", value: "—", note: "Phase 5" },
        ].map((item) => (
          <div key={item.label} className="rounded-card border border-line bg-surface p-4">
            <p className="text-xs font-medium text-muted">{item.label}</p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-ink">{item.value}</p>
            <p className="mt-1 text-[11px] font-medium text-muted">{item.note}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_0.6fr]">
        <section className="rounded-card border border-line bg-surface">
          <div className="flex min-h-14 items-center justify-between border-b border-line px-4">
            <h2 className="text-sm font-semibold text-ink">Foundation checklist</h2>
            <Badge variant="success">
              <BadgeCheck aria-hidden="true" className="size-3.5" />
              Phase 2
            </Badge>
          </div>
          <ul className="divide-y divide-line">
            {foundations.map(({ label, description, icon: Icon }) => (
              <li key={label} className="flex items-start gap-3 px-4 py-3.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-control border border-line bg-page text-gold-dark">
                  <Icon aria-hidden="true" className="size-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink">{label}</p>
                  <p className="mt-0.5 text-xs text-muted">{description}</p>
                </div>
                <Badge variant="success" className="ml-auto shrink-0">
                  Ready
                </Badge>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-4">
          <div className="rounded-card border border-line bg-surface p-4">
            <h2 className="text-sm font-semibold text-ink">Your access</h2>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Role</dt>
                <dd className="font-semibold text-ink">{session.user.role}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Email</dt>
                <dd className="truncate font-medium text-ink">{session.user.email}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Customer login</dt>
                <dd className="font-medium text-ink">OTP</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-card border border-line bg-surface p-4">
            <h2 className="text-sm font-semibold text-ink">Quick links</h2>
            <div className="mt-3 space-y-1">
              <Link
                href="/"
                className="flex min-h-11 items-center gap-2 rounded-control px-2 text-xs font-semibold text-ink hover:bg-page"
              >
                <LayoutDashboard aria-hidden="true" className="size-4 text-muted" />
                View storefront
              </Link>
              {isDesignSystemEnabled ? (
                <Link
                  href="/design-system"
                  className="flex min-h-11 items-center gap-2 rounded-control px-2 text-xs font-semibold text-ink hover:bg-page"
                >
                  <Palette aria-hidden="true" className="size-4 text-muted" />
                  Component catalogue
                </Link>
              ) : null}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
