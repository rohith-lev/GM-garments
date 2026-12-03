"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Phone,
  Mail,
  MapPin,
  ShoppingBag,
  IndianRupee,
  Calendar,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  Heart,
  Star,
  Truck,
} from "lucide-react";

import { formatPaise } from "@/lib/pricing/money";
import { useToast } from "@/components/ui/toast";

export type CustomerDetailData = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  isActive: boolean;
  phoneVerifiedAt: string | null;
  emailVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
  wishlistCount: number;
  reviewCount: number;
  orderCount: number;
  totalSpentPaise: number;
  avgOrderValuePaise: number;
  addresses: {
    id: string;
    fullName: string;
    phone: string;
    line1: string;
    line2: string | null;
    city: string;
    state: string;
    pinCode: string;
    type: string;
    isDefault: boolean;
  }[];
  orders: {
    id: string;
    number: string;
    status: string;
    subtotalPaise: number;
    taxPaise: number;
    shippingPaise: number;
    couponDiscountPaise: number;
    totalPaise: number;
    trackingNumber: string | null;
    carrier: string | null;
    createdAt: string;
    paymentStatus: string | null;
    paymentProvider: string | null;
    items: {
      id: string;
      productName: string;
      variantLabel: string;
      sku: string;
      quantity: number;
      unitPricePaise: number;
      totalPaise: number;
    }[];
  }[];
};

export function CustomerDetailClient({ initialData }: { initialData: CustomerDetailData }) {
  const { toast } = useToast();
  const [customer, setCustomer] = React.useState<CustomerDetailData>(initialData);
  const [toggling, setToggling] = React.useState(false);

  async function toggleAccountStatus() {
    setToggling(true);
    try {
      const nextActive = !customer.isActive;
      const res = await fetch(`/api/admin/customers/${customer.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextActive }),
      });
      if (!res.ok) throw new Error("Failed to update customer status");
      setCustomer((prev) => ({ ...prev, isActive: nextActive }));
      toast({
        title: nextActive ? "Customer account activated" : "Customer account deactivated",
        variant: "success",
      });
    } catch (err: any) {
      toast({ title: err.message || "Update failed", variant: "error" });
    } finally {
      setToggling(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col gap-3 rounded border border-line bg-surface p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/customers"
            className="inline-flex size-9 items-center justify-center rounded border border-line bg-page text-muted hover:text-ink transition-colors"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold text-ink">{customer.name}</h1>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                  customer.isActive ? "bg-green-100 text-green-800" : "bg-red-100 text-red-700"
                }`}
              >
                {customer.isActive ? "Active" : "Inactive"}
              </span>
              {(customer.phoneVerifiedAt || customer.emailVerifiedAt) && (
                <span className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-bold text-gold-dark">
                  <CheckCircle2 className="size-3" />
                  Verified
                </span>
              )}
            </div>
            <p className="font-mono text-[11px] text-muted">Customer ID: {customer.id}</p>
          </div>
        </div>

        <button
          type="button"
          disabled={toggling}
          onClick={toggleAccountStatus}
          className={`inline-flex min-h-9 items-center gap-1.5 rounded px-3.5 text-xs font-bold transition-colors disabled:opacity-50 ${
            customer.isActive
              ? "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
              : "bg-green-600 text-white hover:bg-green-700"
          }`}
        >
          {customer.isActive ? <ShieldAlert className="size-3.5" /> : <ShieldCheck className="size-3.5" />}
          <span>{customer.isActive ? "Deactivate Account" : "Activate Account"}</span>
        </button>
      </div>

      {/* KPI Metrics */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded border border-line bg-surface p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Total Orders</span>
            <ShoppingBag className="size-4 text-blue-600" />
          </div>
          <p className="mt-1.5 text-2xl font-black text-ink">{customer.orderCount}</p>
        </div>
        <div className="rounded border border-line bg-surface p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Lifetime Spend</span>
            <IndianRupee className="size-4 text-gold-dark" />
          </div>
          <p className="mt-1.5 text-2xl font-black text-ink">{formatPaise(customer.totalSpentPaise)}</p>
        </div>
        <div className="rounded border border-line bg-surface p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Average Order Value</span>
            <IndianRupee className="size-4 text-green-600" />
          </div>
          <p className="mt-1.5 text-2xl font-black text-ink">{formatPaise(customer.avgOrderValuePaise)}</p>
        </div>
        <div className="rounded border border-line bg-surface p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Saved Addresses</span>
            <MapPin className="size-4 text-gold" />
          </div>
          <p className="mt-1.5 text-2xl font-black text-ink">{customer.addresses.length}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: Personal Info & Addresses */}
        <div className="space-y-6">
          <div className="rounded border border-line bg-surface p-5 shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-ink border-b border-line pb-2">
              Personal & Contact Details
            </h2>
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center gap-2 text-ink">
                <Phone className="size-3.5 text-muted shrink-0" />
                <span className="font-semibold">{customer.phone || "No phone added"}</span>
              </div>
              <div className="flex items-center gap-2 text-ink">
                <Mail className="size-3.5 text-muted shrink-0" />
                <span className="truncate">{customer.email || "No email added"}</span>
              </div>
              <div className="flex items-center gap-2 text-muted">
                <Calendar className="size-3.5 shrink-0" />
                <span>
                  Joined{" "}
                  {new Date(customer.createdAt).toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
              </div>
              <div className="flex items-center gap-4 pt-2 border-t border-line text-muted">
                <span className="inline-flex items-center gap-1">
                  <Heart className="size-3.5 text-red-500" />
                  {customer.wishlistCount} wishlist
                </span>
                <span className="inline-flex items-center gap-1">
                  <Star className="size-3.5 text-gold" />
                  {customer.reviewCount} reviews
                </span>
              </div>
            </div>
          </div>

          <div className="rounded border border-line bg-surface p-5 shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-ink border-b border-line pb-2">
              Saved Delivery Addresses ({customer.addresses.length})
            </h2>
            {customer.addresses.length === 0 ? (
              <p className="text-xs text-muted">No saved addresses yet.</p>
            ) : (
              <div className="space-y-3">
                {customer.addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="rounded border border-line bg-page p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-ink">{addr.fullName}</span>
                      <div className="flex items-center gap-1">
                        <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] font-semibold uppercase text-muted border border-line">
                          {addr.type}
                        </span>
                        {addr.isDefault && (
                          <span className="rounded bg-gold/20 px-1.5 py-0.5 text-[10px] font-bold text-gold-dark">
                            Default
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="text-ink">
                      {addr.line1}
                      {addr.line2 ? `, ${addr.line2}` : ""}
                    </p>
                    <p className="text-muted">
                      {addr.city}, {addr.state} — <strong className="text-ink">{addr.pinCode}</strong>
                    </p>
                    <p className="text-muted">Phone: {addr.phone}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Order History */}
        <div className="lg:col-span-2 rounded border border-line bg-surface p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-2">
            <h2 className="text-sm font-bold text-ink">
              Order History ({customer.orders.length})
            </h2>
            <Link
              href="/admin/orders"
              className="text-xs font-semibold text-gold-dark hover:underline"
            >
              Manage in Orders →
            </Link>
          </div>

          {customer.orders.length === 0 ? (
            <div className="py-12 text-center text-xs text-muted">
              This customer has not placed any orders yet.
            </div>
          ) : (
            <div className="space-y-4">
              {customer.orders.map((order) => (
                <div
                  key={order.id}
                  className="rounded border border-line bg-page p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
                    <div>
                      <span className="font-mono text-xs font-bold text-ink">{order.number}</span>
                      <span className="ml-2 text-[11px] text-muted">
                        {new Date(order.createdAt).toLocaleString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {order.paymentStatus && (
                        <span className="rounded bg-surface px-2 py-0.5 text-[10px] font-semibold text-muted border border-line">
                          {order.paymentProvider || "PAYMENT"}: {order.paymentStatus}
                        </span>
                      )}
                      <span className="rounded-full bg-gold/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-gold-dark">
                        {order.status.replace(/_/g, " ")}
                      </span>
                    </div>
                  </div>

                  {/* Items */}
                  <div className="divide-y divide-line">
                    {order.items.map((item) => (
                      <div key={item.id} className="flex items-center justify-between py-1.5 text-xs">
                        <div>
                          <p className="font-semibold text-ink">{item.productName}</p>
                          <p className="text-[11px] text-muted">
                            {item.variantLabel} • SKU: {item.sku} • Qty: {item.quantity}
                          </p>
                        </div>
                        <span className="font-bold text-ink">{formatPaise(item.totalPaise)}</span>
                      </div>
                    ))}
                  </div>

                  {/* Totals & Tracking */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2 text-xs">
                    <div className="flex items-center gap-2 text-muted">
                      {order.trackingNumber ? (
                        <span className="inline-flex items-center gap-1 text-ink">
                          <Truck className="size-3.5 text-gold" />
                          {order.carrier || "Courier"}: <strong className="font-mono">{order.trackingNumber}</strong>
                        </span>
                      ) : (
                        <span>No tracking assigned</span>
                      )}
                    </div>
                    <div className="text-right space-x-3 text-[11px] text-muted">
                      <span>Subtotal: {formatPaise(order.subtotalPaise)}</span>
                      {order.taxPaise > 0 && <span>GST: {formatPaise(order.taxPaise)}</span>}
                      {order.shippingPaise > 0 && <span>Shipping: {formatPaise(order.shippingPaise)}</span>}
                      <span className="text-xs font-black text-ink">
                        Total: {formatPaise(order.totalPaise)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

