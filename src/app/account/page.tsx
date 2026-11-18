import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, MapPin, Package, UserRound } from "lucide-react";

import { EmptyState } from "@/components/ui/skeleton";
import { getCustomerSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "My account",
};

function maskIdentifier(value: string | null, channel: "phone" | "email") {
  if (!value) return "Not added";
  if (channel === "email") {
    const [name, domain] = value.split("@");
    if (!name || !domain) return value;
    return `${name.slice(0, 2)}***@${domain}`;
  }
  return `${value.slice(0, 3)}******${value.slice(-2)}`;
}

export default async function AccountPage() {
  const session = await getCustomerSession();
  if (!session) return null;

  const { user } = session;
  const greetingName = user.name || "there";

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">My account</p>
        <h1 className="mt-1 text-2xl font-bold text-ink">Hello, {greetingName}</h1>
        <p className="mt-1 text-sm text-muted">Manage your details, orders and saved addresses.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-card border border-line bg-surface p-4">
          <div className="flex items-center gap-2">
            <UserRound aria-hidden="true" className="size-4 text-gold-dark" />
            <h2 className="text-sm font-semibold text-ink">Profile</h2>
          </div>
          <dl className="mt-3 space-y-2 text-xs">
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Name</dt>
              <dd className="font-medium text-ink">{user.name || "Not added"}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Phone</dt>
              <dd className="font-medium text-ink">
                {maskIdentifier(user.phone, "phone")}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Email</dt>
              <dd className="truncate font-medium text-ink">
                {maskIdentifier(user.email, "email")}
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-card border border-line bg-surface p-4">
          <div className="flex items-center gap-2">
            <MapPin aria-hidden="true" className="size-4 text-gold-dark" />
            <h2 className="text-sm font-semibold text-ink">Addresses</h2>
          </div>
          <p className="mt-3 text-xs leading-5 text-muted">
            Saved delivery addresses will appear here when checkout is enabled.
          </p>
          <p className="mt-3 inline-flex min-h-8 items-center rounded-full bg-page px-2.5 text-[11px] font-semibold text-muted">
            No saved addresses
          </p>
        </section>

        <section className="rounded-card border border-line bg-surface p-4">
          <div className="flex items-center gap-2">
            <Package aria-hidden="true" className="size-4 text-gold-dark" />
            <h2 className="text-sm font-semibold text-ink">Orders</h2>
          </div>
          <p className="mt-3 text-xs leading-5 text-muted">
            Track every purchase and download invoices from one place.
          </p>
          <p className="mt-3 text-2xl font-bold tabular-nums text-ink">0</p>
          <p className="text-[11px] text-muted">orders placed</p>
        </section>
      </div>

      <section className="rounded-card border border-line bg-surface">
        <div className="flex min-h-14 items-center justify-between border-b border-line px-4">
          <h2 className="text-sm font-semibold text-ink">Recent orders</h2>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-ink hover:text-gold-dark"
          >
            Continue shopping
            <ChevronRight aria-hidden="true" className="size-3.5" />
          </Link>
        </div>
        <EmptyState
          title="No orders yet"
          description="When you place an order, its status and invoice will appear here."
          action={
            <Link
              href="/"
              className="inline-flex min-h-11 items-center rounded-control border border-ink bg-ink px-4 text-sm font-semibold text-white hover:bg-ink/90"
            >
              Start shopping
            </Link>
          }
        />
      </section>
    </div>
  );
}
