import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import {
  ChevronRight,
  MapPin,
  Package,
  UserRound,
  Calendar,
  CheckCircle2,
  Clock,
  Truck,
  CreditCard,
  ShoppingBag,
  Phone,
  Mail,
  ArrowRight,
} from "lucide-react";

import { getCustomerSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { formatPaise } from "@/lib/pricing/money";
import { cn } from "@/lib/utils/cn";

export const metadata: Metadata = {
  title: "My Account – GM Garments",
};

export const dynamic = "force-dynamic";

function maskIdentifier(value: string | null, channel: "phone" | "email") {
  if (!value) return "Not added";
  if (channel === "email") {
    const [name, domain] = value.split("@");
    if (!name || !domain) return value;
    return `${name.slice(0, 2)}***@${domain}`;
  }
  return `${value.slice(0, 3)}******${value.slice(-2)}`;
}

function formatOrderDate(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

function getOrderStatusBadge(status: string) {
  switch (status) {
    case "PAID":
      return {
        label: "Paid • Preparing in Tirupur",
        icon: CheckCircle2,
        badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-300",
        dotClass: "bg-emerald-600",
      };
    case "PACKED":
      return {
        label: "Packed & Ready",
        icon: Package,
        badgeClass: "bg-blue-50 text-blue-800 border-blue-300",
        dotClass: "bg-blue-600",
      };
    case "SHIPPED":
      return {
        label: "Dispatched & In Transit",
        icon: Truck,
        badgeClass: "bg-indigo-50 text-indigo-800 border-indigo-300",
        dotClass: "bg-indigo-600",
      };
    case "OUT_FOR_DELIVERY":
      return {
        label: "Out for Delivery",
        icon: Truck,
        badgeClass: "bg-amber-50 text-amber-800 border-amber-300",
        dotClass: "bg-amber-600",
      };
    case "DELIVERED":
      return {
        label: "Delivered",
        icon: CheckCircle2,
        badgeClass: "bg-emerald-100 text-emerald-900 border-emerald-400",
        dotClass: "bg-emerald-700",
      };
    case "PENDING_PAYMENT":
      return {
        label: "Payment Pending",
        icon: Clock,
        badgeClass: "bg-amber-50 text-amber-800 border-amber-300",
        dotClass: "bg-amber-500 animate-pulse",
      };
    case "CANCELLED":
    case "PAYMENT_FAILED":
      return {
        label: status === "CANCELLED" ? "Cancelled" : "Payment Failed",
        icon: Clock,
        badgeClass: "bg-red-50 text-red-800 border-red-300",
        dotClass: "bg-red-600",
      };
    default:
      return {
        label: status,
        icon: Package,
        badgeClass: "bg-gray-100 text-gray-800 border-gray-300",
        dotClass: "bg-gray-500",
      };
  }
}

type ShippingAddressData = {
  name?: string;
  phone?: string;
  street?: string;
  city?: string;
  state?: string;
  pincode?: string;
};

export default async function AccountPage() {
  const session = await getCustomerSession();
  if (!session) return null;

  const { user } = session;
  const greetingName = user.name?.split(" ")[0] || "Customer";

  // Query orders & addresses from PostgreSQL database
  const [orders, addresses] = await Promise.all([
    prisma.order.findMany({
      where: {
        status: { not: "PENDING_PAYMENT" },
        OR: [
          { userId: user.id },
          ...(user.phone ? [{ phone: user.phone }, { phone: user.phone.replace("+91", "") }] : []),
        ],
      },
      include: {
        items: true,
        payments: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.address.findMany({
      where: { userId: user.id, deletedAt: null },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    }),
  ]);

  const primaryAddress = addresses[0];
  const totalSpentPaise = orders
    .filter((o) => !["CANCELLED", "PAYMENT_FAILED", "REFUNDED", "EXPIRED", "PENDING_PAYMENT"].includes(o.status))
    .reduce((sum, o) => sum + o.totalPaise, 0);

  return (
    <div className="space-y-6 sm:space-y-8 font-sans">
      {/* ─── Hero Welcome Banner (Light Theme) ───────────────────────────── */}
      <div className="relative overflow-hidden rounded-2xl border border-[#E5E7EB] bg-gradient-to-r from-white via-white to-lime-light p-6 sm:p-8 shadow-xs">
        {/* Subtle Watermark Crest in Corner */}
        <div className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 opacity-[0.08] size-56 sm:size-64">
          <Image
            src="/brand/gm-logo-transparent.png"
            alt=""
            fill
            sizes="(max-width: 640px) 224px, 256px"
            className="rounded-2xl object-contain"
          />
        </div>

        {/* Shimmer Gold Top Accent Bar */}
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#D97706] via-[#F59E0B] to-[#FDE68A]" />

        <div className="relative z-10">
          <p className="text-[11px] font-bold uppercase tracking-widest text-lime-dark">
            Customer Account
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-black text-[#111827] tracking-tight">
            Hello, <span className="text-lime-dark">{greetingName}</span> 👋
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-[#4B5563] max-w-xl">
            Track your surplus clothing and activewear shipments, manage delivery addresses, and access purchase invoices.
          </p>

          {/* KPI Snapshot Pills */}
          <div className="mt-6 flex flex-wrap items-center gap-3 sm:gap-6 pt-2">
            <div className="rounded-xl bg-white border border-[#E5E7EB] px-4 py-2.5 shadow-2xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                Orders Placed
              </p>
              <p className="text-xl font-black text-[#111827] tabular-nums mt-0.5">
                {orders.length}
              </p>
            </div>

            {totalSpentPaise > 0 ? (
              <div className="rounded-xl bg-white border border-[#E5E7EB] px-4 py-2.5 shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                  Total Spent
                </p>
                <p className="text-xl font-black text-lime-dark tabular-nums mt-0.5">
                  {formatPaise(totalSpentPaise)}
                </p>
              </div>
            ) : null}

            <div className="rounded-xl bg-white border border-[#E5E7EB] px-4 py-2.5 shadow-2xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                Saved Addresses
              </p>
              <p className="text-xl font-black text-[#111827] tabular-nums mt-0.5">
                {addresses.length}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ─── 3 Overview Cards ────────────────────────────────────────────── */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {/* Profile Card */}
        <section className="relative overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-xs hover:border-[#D97706]/50 hover:shadow-md transition-all duration-200">
          <div className="flex items-center gap-3 mb-4 pb-3 border-b border-[#F3F4F6]">
            <div className="grid size-9 place-items-center rounded-xl bg-lime-light border border-lime-soft text-lime-dark">
              <UserRound className="size-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#111827]">Personal Profile</h2>
              <p className="text-[11px] text-[#6B7280]">Account contact info</p>
            </div>
          </div>

          <dl className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[#6B7280] flex items-center gap-1.5">
                <UserRound className="size-3.5 text-[#9CA3AF]" />
                <span>Name</span>
              </dt>
              <dd className="font-semibold text-[#111827] truncate">
                {user.name || "Customer"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[#6B7280] flex items-center gap-1.5">
                <Phone className="size-3.5 text-[#9CA3AF]" />
                <span>Phone</span>
              </dt>
              <dd className="font-semibold font-mono text-[#111827]">
                {maskIdentifier(user.phone, "phone")}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[#6B7280] flex items-center gap-1.5">
                <Mail className="size-3.5 text-[#9CA3AF]" />
                <span>Email</span>
              </dt>
              <dd className="font-semibold text-[#111827] truncate max-w-[160px]">
                {maskIdentifier(user.email, "email")}
              </dd>
            </div>
          </dl>
        </section>

        {/* Addresses Card */}
        <section className="relative overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-xs hover:border-[#D97706]/50 hover:shadow-md transition-all duration-200">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#F3F4F6]">
            <div className="flex items-center gap-3">
              <div className="grid size-9 place-items-center rounded-xl bg-lime-light border border-lime-soft text-lime-dark">
                <MapPin className="size-4.5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#111827]">Saved Address</h2>
                <p className="text-[11px] text-[#6B7280]">Default delivery destination</p>
              </div>
            </div>
            {addresses.length > 0 ? (
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                {addresses.length} saved
              </span>
            ) : null}
          </div>

          {primaryAddress ? (
            <div className="space-y-1.5 text-xs">
              <p className="font-bold text-[#111827] flex items-center justify-between">
                <span>{primaryAddress.fullName}</span>
                <span className="text-[10px] bg-amber-100 text-amber-900 border border-amber-300 font-bold px-2 py-0.2 rounded-full">
                  DEFAULT
                </span>
              </p>
              <p className="text-[#4B5563] leading-relaxed">
                {primaryAddress.line1}, {primaryAddress.city}, {primaryAddress.state} —{" "}
                <span className="font-bold text-[#111827]">{primaryAddress.pinCode}</span>
              </p>
              <p className="text-[11px] text-[#6B7280] flex items-center gap-1.5 pt-1">
                <Phone className="size-3 text-[#9CA3AF]" />
                <span>Contact: {primaryAddress.phone}</span>
              </p>
            </div>
          ) : (
            <div className="py-2 text-center text-xs text-[#6B7280]">
              <p>No saved addresses yet.</p>
              <p className="text-[11px] text-[#9CA3AF] mt-0.5">
                Delivery address is automatically saved when placing an order.
              </p>
            </div>
          )}
        </section>

        {/* Orders Placed Card */}
        <section className="relative overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-xs hover:border-[#D97706]/50 hover:shadow-md transition-all duration-200 sm:col-span-2 lg:col-span-1">
          <div className="flex items-center gap-3 mb-4 pb-3 border-b border-[#F3F4F6]">
            <div className="grid size-9 place-items-center rounded-xl bg-lime-light border border-lime-soft text-lime-dark">
              <Package className="size-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#111827]">Orders Summary</h2>
              <p className="text-[11px] text-[#6B7280]">Purchases &amp; fulfillment</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] p-3 text-center">
              <p className="text-2xl font-black text-[#111827] tabular-nums">{orders.length}</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280] mt-0.5">
                Total Placed
              </p>
            </div>
            <div className="rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] p-3 text-center">
              <p className="text-2xl font-black text-emerald-700 tabular-nums">
                {
                  orders.filter((o) =>
                    ["PAID", "PACKED", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"].includes(o.status),
                  ).length
                }
              </p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 mt-0.5">
                Completed
              </p>
            </div>
          </div>

          {orders.length > 0 ? (
            <p className="mt-3 text-[11px] text-[#6B7280] text-center">
              Free Express shipping on orders ₹999+ directly from Tirupur textile hub.
            </p>
          ) : null}
        </section>
      </div>

      {/* ─── Recent Orders List (Light Theme) ────────────────────────────── */}
      <section className="rounded-2xl border border-[#E5E7EB] bg-white shadow-xs overflow-hidden">
        {/* Section Header */}
        <div className="flex min-h-14 items-center justify-between border-b border-[#E5E7EB] px-5 sm:px-6 bg-[#FAFAFA]">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base sm:text-lg font-black text-[#111827]">Recent Orders</h2>
            {orders.length > 0 ? (
              <span className="rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                {orders.length}
              </span>
            ) : null}
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-1 text-xs font-bold text-lime-dark hover:text-[#92400E] hover:underline transition-colors"
          >
            <span>Continue shopping</span>
            <ArrowRight className="size-3.5" />
          </Link>
        </div>

        {/* Empty State */}
        {orders.length === 0 ? (
          <div className="p-12 text-center">
            <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-lime-light border border-lime-soft text-lime-dark">
              <ShoppingBag className="size-7" />
            </div>
            <h3 className="text-base font-bold text-[#111827]">No Orders Yet</h3>
            <p className="mt-1 text-xs sm:text-sm text-[#6B7280] max-w-sm mx-auto">
              When you place an order, its real-time shipping tracking, payment receipt, and invoice will appear here.
            </p>
            <Link
              href="/"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#111827] hover:bg-[#1F2937] px-6 py-2.5 text-xs font-bold text-white transition-all shadow-xs"
            >
              <ShoppingBag className="size-4" />
              <span>Explore Products</span>
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-[#E5E7EB]">
            {orders.map((order) => {
              const badge = getOrderStatusBadge(order.status);
              const shipping = (order.shippingAddress as ShippingAddressData) || {};

              return (
                <div key={order.id} className="p-5 sm:p-6 space-y-4 hover:bg-[#FAFCFF] transition-colors">
                  {/* Order Top Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#F3F4F6]">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                        <span className="font-mono text-xs sm:text-sm font-bold text-[#111827] bg-white border border-[#D1D5DB] px-2.5 py-0.5 rounded-md shadow-2xs">
                          {order.number}
                        </span>

                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold shadow-2xs",
                            badge.badgeClass
                          )}
                        >
                          <span className={cn("size-1.5 rounded-full shrink-0", badge.dotClass)} />
                          <span>{badge.label}</span>
                        </span>
                      </div>

                      <p className="flex items-center gap-1.5 text-xs text-[#6B7280]">
                        <Calendar className="size-3.5 text-[#9CA3AF] shrink-0" />
                        <span>Placed on {formatOrderDate(order.createdAt)}</span>
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-base sm:text-lg font-black text-[#111827] tabular-nums">
                        {formatPaise(order.totalPaise)}
                      </p>
                      <p className="text-[11px] text-[#6B7280]">
                        {order.items.length} {order.items.length === 1 ? "item" : "items"}
                      </p>
                    </div>
                  </div>

                  {/* Order Items List */}
                  <div className="space-y-3 pt-1">
                    {order.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-3 sm:gap-4 p-2 rounded-xl bg-white border border-[#F3F4F6] hover:border-[#E5E7EB] transition-colors"
                      >
                        {/* Thumbnail */}
                        <div className="relative size-14 sm:size-16 shrink-0 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] overflow-hidden shadow-2xs">
                          {item.imageUrl && !item.imageUrl.includes("placeholder") ? (
                            <Image
                              src={item.imageUrl}
                              alt={item.productName}
                              fill
                              sizes="64px"
                              className="object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[#9CA3AF]">
                              <Package className="size-6" />
                            </div>
                          )}
                        </div>

                        {/* Title & Info */}
                        <div className="flex-1 min-w-0">
                          {item.brandName ? (
                            <p className="text-[10px] font-black uppercase tracking-wider text-lime-dark">
                              {item.brandName}
                            </p>
                          ) : null}
                          <p className="text-xs sm:text-sm font-bold text-[#111827] line-clamp-1">
                            {item.productName}
                          </p>
                          <p className="text-xs text-[#6B7280] mt-0.5">
                            Variant:{" "}
                            <span className="font-semibold text-[#374151]">
                              {item.variantLabel}
                            </span>{" "}
                            • Qty:{" "}
                            <span className="font-semibold text-[#111827]">
                              {item.quantity}
                            </span>
                          </p>
                        </div>

                        {/* Price */}
                        <div className="text-right shrink-0">
                          <p className="text-xs sm:text-sm font-black text-[#111827] tabular-nums">
                            {formatPaise(item.totalPaise)}
                          </p>
                          {item.quantity > 1 ? (
                            <p className="text-[10px] text-[#6B7280]">
                              {formatPaise(item.unitPricePaise)} each
                            </p>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Shipping & Payment Summary Bar */}
                  <div className="rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] p-3 sm:p-3.5 text-xs text-[#4B5563] grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="flex items-start gap-2">
                      <MapPin className="size-3.5 text-lime-dark shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-[#111827]">Shipping To: </span>
                        <span>
                          {[shipping.name, shipping.street, shipping.city, shipping.state]
                            .filter(Boolean)
                            .join(", ")}
                          {shipping.pincode ? ` — ${shipping.pincode}` : ""}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-start gap-2">
                      <CreditCard className="size-3.5 text-lime-dark shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-[#111827]">Payment: </span>
                        <span
                          className={
                            ["PAID", "PACKED", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"].includes(order.status)
                              ? "text-emerald-700 font-bold"
                              : ["CANCELLED", "PAYMENT_FAILED", "EXPIRED"].includes(order.status)
                                ? "text-red-700 font-bold"
                                : "text-amber-700 font-bold"
                          }
                        >
                          {["PAID", "PACKED", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"].includes(order.status)
                            ? "✓ Verified"
                            : order.status === "REFUNDED"
                              ? "Refunded"
                              : order.status === "CANCELLED"
                                ? "Cancelled"
                                : order.status === "PAYMENT_FAILED"
                                  ? "Payment Failed"
                                  : order.status === "EXPIRED"
                                    ? "Expired"
                                    : "Payment Pending"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Order Logistics & Live Tracking Link */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-2">
                      {order.carrier || order.trackingNumber ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-800 bg-indigo-50 border border-indigo-200 px-3 py-1 rounded-full shadow-2xs">
                          <Truck className="size-3.5 text-indigo-600" />
                          <span>
                            {order.carrier || "Courier Partner"}
                            {order.trackingNumber ? ` • AWB: ${order.trackingNumber}` : ""}
                          </span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#6B7280]">
                          <Package className="size-3.5 text-[#9CA3AF]" />
                          <span>Tirupur Hub Express Fulfillment</span>
                        </span>
                      )}
                    </div>

                    <Link
                      href={`/account/orders/${order.id}`}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#111827] hover:bg-[#1F2937] text-white px-4 py-2 text-xs font-bold transition-all shadow-xs hover:shadow-md cursor-pointer"
                    >
                      <span>Track Order</span>
                      <ArrowRight className="size-3.5 text-amber-400" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
