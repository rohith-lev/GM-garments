import type { Metadata } from "next";
import Link from "next/link";
import {
  ShoppingBag,
  TrendingUp,
  Package,
  Sparkles,
  ArrowRight,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Image as ImageIcon,
  Tag,
  ExternalLink,
  ShieldCheck,
  Boxes,
  CircleDot,
  Truck,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { getAdminSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { formatPaise } from "@/lib/pricing/money";

export const metadata: Metadata = {
  title: "Admin Dashboard | GM Garments",
};

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const session = await getAdminSession();
  if (!session) return null;

  // Real-time live store metrics from PostgreSQL
  const [
    totalOrdersCount,
    paidOrders,
    publishedProductsCount,
    totalVariantsCount,
    activeOffersCount,
    activeBannersCount,
    recentOrders,
    lowestStockItems,
    categoryCount,
  ] = await Promise.all([
    prisma.order.count({ where: { status: { not: "PENDING_PAYMENT" } } }),
    prisma.order.findMany({
      where: { status: { in: ["PAID", "PACKED", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"] } },
      select: { totalPaise: true },
    }),
    prisma.product.count({ where: { status: "PUBLISHED" } }),
    prisma.productVariant.count(),
    prisma.offer.count({ where: { isActive: true } }),
    prisma.banner.count({ where: { isActive: true } }),
    prisma.order.findMany({
      where: { status: { not: "PENDING_PAYMENT" } },
      take: 6,
      orderBy: { createdAt: "desc" },
      include: {
        items: true,
        user: { select: { name: true, phone: true } },
      },
    }),
    prisma.inventory.findMany({
      where: { onHand: { lte: 25 } },
      take: 5,
      include: {
        variant: {
          include: {
            product: { select: { id: true, name: true, slug: true } },
          },
        },
      },
      orderBy: { onHand: "asc" },
    }),
    prisma.category.count(),
  ]);

  const totalRevenuePaise = paidOrders.reduce((sum, o) => sum + o.totalPaise, 0);
  const paidOrdersCount = paidOrders.length;

  return (
    <div className="space-y-6">
      {/* Header section with live stats badge */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex size-2 rounded-full bg-emerald-500 animate-pulse" />
            <p className="text-xs font-bold uppercase tracking-wider text-muted">Store Live • Tirupur Hub</p>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-ink">
            Store Performance & Operations
          </h1>
          <p className="mt-0.5 text-xs text-muted">
            Real-time surplus garments inventory, orders, customer fulfillment, and marketing metrics.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/"
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:bg-page transition-colors shadow-xs"
          >
            <ExternalLink className="size-3.5 text-gold-dark" />
            <span>Storefront</span>
          </Link>
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-charcoal hover:bg-primary-dark transition-colors shadow-xs"
          >
            <Truck className="size-3.5" />
            <span>Manage Orders</span>
          </Link>
        </div>
      </div>

      {/* Top Level Metric KPIs (4 Cards) */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Key store metrics">
        {/* Metric 1: Revenue */}
        <div className="relative overflow-hidden rounded-xl border border-line bg-surface p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted">Total Paid Revenue</span>
            <div className="grid size-8 place-items-center rounded-lg bg-emerald-50 text-emerald-600">
              <TrendingUp className="size-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-black text-ink">{formatPaise(totalRevenuePaise)}</p>
          <div className="mt-2 flex items-center justify-between text-[11px]">
            <span className="font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
              {paidOrdersCount} Paid Orders
            </span>
            <span className="text-muted">Razorpay Verified</span>
          </div>
        </div>

        {/* Metric 2: Total Orders */}
        <div className="relative overflow-hidden rounded-xl border border-line bg-surface p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted">Total Orders Placed</span>
            <div className="grid size-8 place-items-center rounded-lg bg-amber-50 text-gold-dark">
              <ShoppingBag className="size-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-black text-ink">{totalOrdersCount}</p>
          <div className="mt-2 flex items-center justify-between text-[11px]">
            <span className="text-muted">{paidOrdersCount} Paid & Verified</span>
            <Link href="/admin/orders" className="font-semibold text-gold-dark hover:underline">
              View all →
            </Link>
          </div>
        </div>

        {/* Metric 3: Active Catalog */}
        <div className="relative overflow-hidden rounded-xl border border-line bg-surface p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted">Published Catalog</span>
            <div className="grid size-8 place-items-center rounded-lg bg-blue-50 text-blue-600">
              <Package className="size-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-black text-ink">{publishedProductsCount}</p>
          <div className="mt-2 flex items-center justify-between text-[11px]">
            <span className="text-muted">{totalVariantsCount} SKUs across {categoryCount} categories</span>
            <Link href="/admin/inventory" className="font-semibold text-blue-600 hover:underline">
              Inventory →
            </Link>
          </div>
        </div>

        {/* Metric 4: Campaigns & Offers */}
        <div className="relative overflow-hidden rounded-xl border border-line bg-surface p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted">Active Marketing</span>
            <div className="grid size-8 place-items-center rounded-lg bg-purple-50 text-purple-600">
              <Sparkles className="size-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-black text-ink">{activeOffersCount + activeBannersCount}</p>
          <div className="mt-2 flex items-center justify-between text-[11px]">
            <span className="text-muted">{activeBannersCount} Live Banners • {activeOffersCount} Offers</span>
            <Link href="/admin/offers" className="font-semibold text-purple-600 hover:underline">
              Campaigns →
            </Link>
          </div>
        </div>
      </section>

      {/* Main Grid: Recent Orders & Quick Controls */}
      <div className="grid gap-5 xl:grid-cols-[1.6fr_0.8fr]">
        {/* Left Column: Recent Orders & Quick Navigation */}
        <div className="space-y-5">
          {/* Recent Orders Card */}
          <div className="rounded-xl border border-line bg-surface shadow-xs">
            <div className="flex min-h-13 items-center justify-between border-b border-line px-5 py-3">
              <div>
                <h2 className="text-sm font-bold text-ink">Recent Customer Orders</h2>
                <p className="text-[11px] text-muted">Latest purchases and logistics tracking</p>
              </div>
              <Link
                href="/admin/orders"
                className="inline-flex items-center gap-1 text-xs font-bold text-gold-dark hover:underline"
              >
                <span>All Orders</span>
                <ArrowRight className="size-3.5" />
              </Link>
            </div>

            {recentOrders.length === 0 ? (
              <div className="py-12 text-center">
                <ShoppingBag className="mx-auto size-8 text-muted" />
                <p className="mt-2 text-xs font-semibold text-ink">No customer orders yet</p>
                <p className="text-[11px] text-muted">Orders will appear here as soon as customers checkout.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-line bg-page/60 text-[11px] font-bold uppercase tracking-wider text-muted">
                      <th className="py-2.5 px-4">Order #</th>
                      <th className="py-2.5 px-4">Customer</th>
                      <th className="py-2.5 px-4">Items</th>
                      <th className="py-2.5 px-4">Total</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {recentOrders.map((order) => {
                      const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
                      const isPaid = order.status === "PAID" || order.status === "DELIVERED";
                      const isPending = order.status === "PENDING_PAYMENT";

                      return (
                        <tr key={order.id} className="hover:bg-page/50 transition-colors">
                          <td className="py-3 px-4 font-mono font-bold text-ink">
                            <Link href="/admin/orders" className="hover:text-gold-dark hover:underline">
                              {order.number}
                            </Link>
                          </td>
                          <td className="py-3 px-4 font-medium text-ink">
                            {order.user?.name || "Customer"}
                            {order.user?.phone && (
                              <span className="block text-[10px] text-muted">{order.user.phone}</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-muted">{itemCount} items</td>
                          <td className="py-3 px-4 font-bold text-ink">{formatPaise(order.totalPaise)}</td>
                          <td className="py-3 px-4">
                            {isPaid ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                <CheckCircle2 className="size-3" />
                                {order.status}
                              </span>
                            ) : isPending ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                                <Clock className="size-3" />
                                PENDING
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                                {order.status}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right text-[11px] text-muted">
                            {new Date(order.createdAt).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                            })}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Quick Management Shortcuts */}
          <div className="rounded-xl border border-line bg-surface p-5 shadow-xs">
            <h2 className="text-sm font-bold text-ink mb-3">Admin Control Center</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              <Link
                href="/admin/inventory"
                className="flex flex-col items-center justify-center gap-2 rounded-lg border border-line bg-page p-3.5 text-center hover:border-gold hover:bg-surface transition-colors"
              >
                <div className="grid size-9 place-items-center rounded-lg bg-amber-50 text-gold-dark">
                  <Boxes className="size-4.5" />
                </div>
                <div>
                  <span className="text-xs font-bold text-ink block">Inventory</span>
                  <span className="text-[10px] text-muted">Stock & Audits</span>
                </div>
              </Link>

              <Link
                href="/admin/products"
                className="flex flex-col items-center justify-center gap-2 rounded-lg border border-line bg-page p-3.5 text-center hover:border-gold hover:bg-surface transition-colors"
              >
                <div className="grid size-9 place-items-center rounded-lg bg-blue-50 text-blue-600">
                  <Package className="size-4.5" />
                </div>
                <div>
                  <span className="text-xs font-bold text-ink block">Products</span>
                  <span className="text-[10px] text-muted">Catalog & Variants</span>
                </div>
              </Link>

              <Link
                href="/admin/orders"
                className="flex flex-col items-center justify-center gap-2 rounded-lg border border-line bg-page p-3.5 text-center hover:border-gold hover:bg-surface transition-colors"
              >
                <div className="grid size-9 place-items-center rounded-lg bg-emerald-50 text-emerald-600">
                  <Truck className="size-4.5" />
                </div>
                <div>
                  <span className="text-xs font-bold text-ink block">Fulfillment</span>
                  <span className="text-[10px] text-muted">Courier Tracking</span>
                </div>
              </Link>

              <Link
                href="/admin/banners"
                className="flex flex-col items-center justify-center gap-2 rounded-lg border border-line bg-page p-3.5 text-center hover:border-gold hover:bg-surface transition-colors"
              >
                <div className="grid size-9 place-items-center rounded-lg bg-amber-50 text-gold-dark">
                  <ImageIcon className="size-4.5" />
                </div>
                <div>
                  <span className="text-xs font-bold text-ink block">Banners</span>
                  <span className="text-[10px] text-muted">Hero Carousel</span>
                </div>
              </Link>

              <Link
                href="/admin/category-circles"
                className="flex flex-col items-center justify-center gap-2 rounded-lg border border-line bg-page p-3.5 text-center hover:border-gold hover:bg-surface transition-colors"
              >
                <div className="grid size-9 place-items-center rounded-lg bg-purple-50 text-purple-600">
                  <CircleDot className="size-4.5" />
                </div>
                <div>
                  <span className="text-xs font-bold text-ink block">Category Circles</span>
                  <span className="text-[10px] text-muted">12 Top Circles</span>
                </div>
              </Link>
            </div>
          </div>
        </div>

        {/* Right Column: Inventory Watch & Admin Profile */}
        <div className="space-y-5">
          {/* Inventory Watch Card */}
          <div className="rounded-xl border border-line bg-surface p-4 shadow-xs">
            <div className="flex items-center justify-between border-b border-line pb-2.5">
              <div className="flex items-center gap-2">
                <Boxes className="size-4 text-gold-dark" />
                <h2 className="text-sm font-bold text-ink">Inventory Monitor</h2>
              </div>
              <Link href="/admin/inventory" className="text-[11px] font-semibold text-gold-dark hover:underline">
                Manage stock →
              </Link>
            </div>

            {lowestStockItems.length === 0 ? (
              <div className="py-6 text-center text-xs text-muted">
                <ShieldCheck className="mx-auto size-6 text-emerald-600 mb-1" />
                <span>All variants have healthy stock levels (&gt; 25 units).</span>
              </div>
            ) : (
              <div className="mt-3 divide-y divide-line">
                {lowestStockItems.map((inv) => (
                  <div key={inv.id} className="py-2 flex items-center justify-between text-xs">
                    <div className="min-w-0 pr-2">
                      <p className="font-semibold text-ink truncate">
                        {inv.variant.product?.name || "Product"}
                      </p>
                      <p className="text-[10px] text-muted">
                        {[inv.variant.colorName, inv.variant.size].filter(Boolean).join(" · ")} • {inv.variant.sku}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        inv.onHand <= 10
                          ? "bg-rose-50 text-rose-700 border border-rose-200"
                          : "bg-amber-50 text-amber-700 border border-amber-200"
                      }`}
                    >
                      {inv.onHand} in stock
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Store Administrator Access Card */}
          <div className="rounded-xl border border-line bg-surface p-4 shadow-xs">
            <h2 className="text-sm font-bold text-ink border-b border-line pb-2">Administrator Session</h2>
            <dl className="mt-3 space-y-2.5 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Admin User</dt>
                <dd className="font-bold text-ink">{session.user.name || "Store Owner"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Security Role</dt>
                <dd className="font-bold text-gold-dark">
                  <span className="rounded bg-gold/15 px-2 py-0.5 text-[10px] uppercase tracking-wider">
                    {session.user.role}
                  </span>
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Email Identity</dt>
                <dd className="truncate font-mono text-[11px] text-ink">{session.user.email}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Database Engine</dt>
                <dd className="font-medium text-emerald-700 flex items-center gap-1">
                  <span className="size-1.5 rounded-full bg-emerald-500" />
                  PostgreSQL 18
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Payment Gateway</dt>
                <dd className="font-medium text-ink">Razorpay (Live / Test)</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}
