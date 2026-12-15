import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ClientRedirect } from "@/components/auth/client-redirect";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Package,
  Truck,
  MapPin,
  CreditCard,
  ExternalLink,
  Phone,
  ShieldCheck,
  Receipt,
  AlertCircle,
  Copy,
} from "lucide-react";

import { getCustomerSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { formatPaise } from "@/lib/pricing/money";
import { cn } from "@/lib/utils/cn";
import type { OrderStatus } from "@prisma/client";

export const metadata: Metadata = {
  title: "Track Order – GM Garments",
};

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ id: string }>;
};

function formatDetailedDate(date: Date | string | null | undefined): string {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(d);
}

const TRACKING_STEPS = [
  { key: "PAID", label: "Order Placed", desc: "Payment confirmed & received" },
  { key: "PACKED", label: "Packed in Tirupur", desc: "Quality-checked & boxed" },
  { key: "SHIPPED", label: "Dispatched / In Transit", desc: "Handed over to courier partner" },
  { key: "OUT_FOR_DELIVERY", label: "Out for Delivery", desc: "Reaching your doorstep today" },
  { key: "DELIVERED", label: "Delivered", desc: "Successfully handed over" },
] as const;

function getStepIndex(status: OrderStatus): number {
  switch (status) {
    case "PENDING_PAYMENT":
      return -1;
    case "PAID":
      return 0;
    case "PACKED":
      return 1;
    case "SHIPPED":
      return 2;
    case "OUT_FOR_DELIVERY":
      return 3;
    case "DELIVERED":
      return 4;
    case "CANCELLED":
    case "REFUNDED":
      return -2;
    case "PAYMENT_FAILED":
    case "EXPIRED":
    case "PENDING_PAYMENT":
    default:
      return -1;
  }
}

export default async function CustomerOrderTrackingPage({ params }: Props) {
  const session = await getCustomerSession();
  const { id } = await params;
  if (!session) {
    return <ClientRedirect to={`/login?next=/account/orders/${encodeURIComponent(id)}`} />;
  }

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      items: true,
      payments: true,
      statusHistory: { orderBy: { createdAt: "asc" } },
    },
  });

  if (!order) {
    notFound();
  }

  // Security check: Customer can only view their own order
  const user = session.user;
  const isOwner =
    order.userId === user.id ||
    (user.phone && (order.phone === user.phone || order.phone === user.phone.replace("+91", "")));

  if (!isOwner) {
    return <ClientRedirect to="/account" />;
  }

  const currentStep = getStepIndex(order.status);
  const isCancelled = order.status === "CANCELLED" || order.status === "REFUNDED";
  const shipping = (order.shippingAddress as any) || {};

  return (
    <div className="max-w-4xl mx-auto space-y-6 sm:space-y-8 font-sans pb-12">
      {/* ─── Breadcrumb & Header ─────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/account"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6B7280] hover:text-[#111827] transition-colors mb-2"
          >
            <ArrowLeft className="size-3.5" />
            <span>Back to My Account</span>
          </Link>

          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl sm:text-2xl font-black text-[#111827]">
              Order <span className="font-mono text-lime-dark">#{order.number}</span>
            </h1>

            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-xs font-bold border",
                order.status === "DELIVERED"
                  ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                  : order.status === "SHIPPED" || order.status === "OUT_FOR_DELIVERY"
                  ? "bg-indigo-50 text-indigo-800 border-indigo-300"
                  : order.status === "PACKED"
                  ? "bg-blue-50 text-blue-800 border-blue-300"
                  : order.status === "CANCELLED"
                  ? "bg-red-50 text-red-800 border-red-300"
                  : "bg-amber-50 text-amber-800 border-amber-300"
              )}
            >
              <span
                className={cn(
                  "size-1.5 rounded-full",
                  order.status === "DELIVERED"
                    ? "bg-emerald-600"
                    : order.status === "SHIPPED"
                    ? "bg-indigo-600"
                    : order.status === "CANCELLED"
                    ? "bg-red-600"
                    : "bg-amber-600 animate-pulse"
                )}
              />
              <span>{order.status.replace(/_/g, " ")}</span>
            </span>
          </div>

          <p className="text-xs text-[#6B7280] mt-1">
            Placed on {formatDetailedDate(order.createdAt)}
          </p>
        </div>

        <div className="text-right space-y-2">
          <div>
            <p className="text-xl sm:text-2xl font-black text-[#111827] tabular-nums">
              {formatPaise(order.totalPaise)}
            </p>
            <p
              className={cn(
                "text-xs font-bold flex items-center justify-end gap-1",
                ["PAYMENT_FAILED", "EXPIRED", "PENDING_PAYMENT"].includes(order.status)
                  ? "text-amber-700"
                  : "text-emerald-700",
              )}
            >
              <ShieldCheck className="size-3.5" />
              <span>
                {order.status === "PAYMENT_FAILED"
                  ? "Payment Failed"
                  : order.status === "EXPIRED"
                    ? "Payment Expired"
                    : order.status === "PENDING_PAYMENT"
                      ? "Payment Pending"
                      : order.status === "CANCELLED"
                        ? "Order Cancelled"
                        : order.status === "REFUNDED"
                          ? "Order Refunded"
                          : order.channel === "POS"
                            ? "Paid at Store POS"
                            : "Prepaid via Razorpay"}
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* ─── Cancelled State Alert ────────────────────────────────────────── */}
      {isCancelled ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-5 sm:p-6 text-red-900 space-y-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="size-5 text-red-600 shrink-0" />
            <h2 className="text-base font-bold">
              {order.status === "REFUNDED" ? "This Order was Refunded" : "This Order was Cancelled"}
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-red-700">
            {order.cancelReason || "Order was cancelled as per customer request or operational verification."}
          </p>
          {order.cancelledAt ? (
            <p className="text-xs text-red-600 font-mono">
              Cancelled on: {formatDetailedDate(order.cancelledAt)}
            </p>
          ) : null}
        </div>
      ) : (
        /* ─── Flipkart-Style Visual Tracking Progress Stepper ─────────────── */
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-7 shadow-xs space-y-6">
          <div className="flex items-center justify-between border-b border-[#F3F4F6] pb-4">
            <div>
              <h2 className="text-base font-black text-[#111827] flex items-center gap-2">
                <Truck className="size-4 text-lime-dark" />
                <span>Live Delivery Progress</span>
              </h2>
              <p className="text-xs text-[#6B7280] mt-0.5">
                Direct shipment from Tirupur Textile Manufacturing Center
              </p>
            </div>

            {order.carrier && order.trackingNumber ? (
              <div className="hidden sm:flex flex-col items-end text-xs">
                <span className="font-bold text-[#111827]">
                  Carrier: {order.carrier}
                </span>
                <span className="text-[#6B7280] font-mono">
                  AWB: {order.trackingNumber}
                </span>
              </div>
            ) : null}
          </div>

          {/* Stepper Graphic */}
          <div className="relative pt-2 pb-4">
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-6 sm:gap-2 relative">
              {TRACKING_STEPS.map((step, idx) => {
                const isPassed = currentStep >= idx;
                const isCurrent = currentStep === idx;

                return (
                  <div key={step.key} className="relative flex sm:flex-col items-start sm:items-center gap-3 sm:gap-2">
                    {/* Connecting Line (Desktop) */}
                    {idx < TRACKING_STEPS.length - 1 ? (
                      <div
                        className={cn(
                          "hidden sm:block absolute top-4 left-1/2 w-full h-1 -z-0 transition-colors",
                          currentStep > idx ? "bg-emerald-500" : "bg-[#E5E7EB]"
                        )}
                      />
                    ) : null}

                    {/* Circle Node */}
                    <div
                      className={cn(
                        "relative z-10 size-8 sm:size-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 transition-all shadow-xs",
                        isCurrent
                          ? "bg-amber-500 text-white ring-4 ring-amber-100"
                          : isPassed
                          ? "bg-emerald-600 text-white shadow-emerald-200"
                          : "bg-white border-2 border-[#D1D5DB] text-[#9CA3AF]"
                      )}
                    >
                      {isPassed && !isCurrent ? (
                        <CheckCircle2 className="size-4" />
                      ) : (
                        <span>{idx + 1}</span>
                      )}
                    </div>

                    {/* Step Labels */}
                    <div className="sm:text-center space-y-0.5">
                      <p
                        className={cn(
                          "text-xs font-bold transition-colors",
                          isPassed
                            ? "text-[#111827]"
                            : isCurrent
                            ? "text-lime-dark"
                            : "text-[#9CA3AF]"
                        )}
                      >
                        {step.label}
                      </p>
                      <p className="text-[11px] text-[#6B7280] max-w-[130px] sm:mx-auto">
                        {step.desc}
                      </p>
                      {step.key === "PAID" && order.createdAt ? (
                        <p className="text-[10px] text-emerald-700 font-mono font-medium">
                          {formatDetailedDate(order.createdAt).split(",")[1]}
                        </p>
                      ) : null}
                      {step.key === "PACKED" && order.packedAt ? (
                        <p className="text-[10px] text-emerald-700 font-mono font-medium">
                          {formatDetailedDate(order.packedAt).split(",")[1]}
                        </p>
                      ) : null}
                      {step.key === "SHIPPED" && order.shippedAt ? (
                        <p className="text-[10px] text-emerald-700 font-mono font-medium">
                          {formatDetailedDate(order.shippedAt).split(",")[1]}
                        </p>
                      ) : null}
                      {step.key === "DELIVERED" && order.deliveredAt ? (
                        <p className="text-[10px] text-emerald-700 font-mono font-medium">
                          {formatDetailedDate(order.deliveredAt).split(",")[1]}
                        </p>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Courier Details Banner (if dispatched or packed) */}
          {order.carrier || order.trackingNumber ? (
            <div className="rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-800 shrink-0">
                  <Truck className="size-5" />
                </div>
                <div>
                  <p className="font-bold text-[#111827]">
                    Dispatched with {order.carrier || "Courier Express Partner"}
                  </p>
                  <p className="text-[#4B5563]">
                    Tracking / Waybill AWB: <strong className="font-mono text-[#111827]">{order.trackingNumber || "Assigned (Generating)"}</strong>
                  </p>
                  {order.shippedAt ? (
                    <p className="text-[11px] text-[#059669] font-medium mt-0.5">
                      Dispatched on {formatDetailedDate(order.shippedAt)}
                    </p>
                  ) : null}
                </div>
              </div>

              {order.trackingUrl && /^https?:\/\//i.test(order.trackingUrl) ? (
                <a
                  href={order.trackingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#111827] hover:bg-black text-white px-3.5 py-1.5 text-xs font-bold transition-all"
                >
                  <span>Track on {order.carrier || "Courier"}</span>
                  <ExternalLink className="size-3" />
                </a>
              ) : null}
            </div>
          ) : order.status === "PACKED" ? (
            <div className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] p-4 text-xs text-blue-900 flex items-center gap-3">
              <div className="size-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 shrink-0">
                <Package className="size-5" />
              </div>
              <div>
                <p className="font-bold text-[#111827]">Order Packed &amp; Quality-Checked</p>
                <p className="text-blue-700">
                  Your garments have been inspected and boxed at our Tirupur textile facility. Courier partner pickup is underway.
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-3.5 text-xs text-amber-900 flex items-center gap-2.5">
              <Clock className="size-4 text-amber-600 shrink-0" />
              <span>
                Your items are currently being hand-picked, folded, and packaged at our Tirupur textile warehouse. Courier tracking details will be updated here as soon as the dispatch vehicle departs.
              </span>
            </div>
          )}
        </div>
      )}

      {/* ─── Two-Column Info Layout: Items & Shipping ─────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left 2 Cols: Order Items */}
        <div className="md:col-span-2 space-y-4">
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6 shadow-xs space-y-4">
            <h2 className="text-base font-black text-[#111827] flex items-center gap-2">
              <Package className="size-4 text-lime-dark" />
              <span>Items in this Order ({order.items.length})</span>
            </h2>

            <div className="divide-y divide-[#F3F4F6]">
              {order.items.map((item) => (
                <div key={item.id} className="py-3.5 flex items-center gap-3 sm:gap-4">
                  {/* Thumbnail */}
                  <div className="relative size-16 sm:size-20 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] overflow-hidden shrink-0 shadow-2xs">
                    {item.imageUrl && !item.imageUrl.includes("placeholder") ? (
                      <Image
                        src={item.imageUrl}
                        alt={item.productName}
                        fill
                        sizes="80px"
                        className="object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#9CA3AF]">
                        <Package className="size-6" />
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    {item.brandName ? (
                      <p className="text-[10px] font-black uppercase tracking-wider text-lime-dark">
                        {item.brandName}
                      </p>
                    ) : null}
                    <h3 className="text-xs sm:text-sm font-bold text-[#111827] line-clamp-1">
                      {item.productName}
                    </h3>
                    <p className="text-xs text-[#6B7280] mt-0.5">
                      Variant: <span className="font-semibold text-[#374151]">{item.variantLabel}</span>
                    </p>
                    <p className="text-xs text-[#6B7280]">
                      SKU: <span className="font-mono text-[11px] text-[#4B5563]">{item.sku}</span> • Qty: <strong className="text-[#111827]">{item.quantity}</strong>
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
          </div>
        </div>

        {/* Right 1 Col: Shipping & Payment Summary */}
        <div className="space-y-4">
          {/* Shipping Address */}
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-[#111827] flex items-center gap-2">
              <MapPin className="size-4 text-lime-dark" />
              <span>Delivery Address</span>
            </h2>

            <div className="text-xs text-[#4B5563] space-y-1">
              <p className="font-bold text-[#111827]">{shipping.name || user.name || "Customer"}</p>
              <p>{shipping.street}</p>
              <p>
                {[shipping.city, shipping.state].filter(Boolean).join(", ")}
                {shipping.pincode ? ` — ${shipping.pincode}` : ""}
              </p>
              <p className="text-[#6B7280] pt-1">
                Phone: <strong className="text-[#111827]">{shipping.phone || order.phone}</strong>
              </p>
            </div>
          </div>

          {/* Payment & Charges Breakdown */}
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-[#111827] flex items-center gap-2">
              <Receipt className="size-4 text-lime-dark" />
              <span>Payment Summary</span>
            </h2>

            <div className="divide-y divide-[#F3F4F6] text-xs space-y-2 pt-1">
              <div className="flex justify-between text-[#4B5563] pt-1">
                <span>Subtotal ({order.items.length} items)</span>
                <span className="font-mono">{formatPaise(order.subtotalPaise)}</span>
              </div>

              {order.itemDiscountPaise > 0 ? (
                <div className="flex justify-between text-emerald-700 pt-1.5">
                  <span>Product Offer Savings</span>
                  <span className="font-mono">- {formatPaise(order.itemDiscountPaise)}</span>
                </div>
              ) : null}

              {order.couponDiscountPaise > 0 ? (
                <div className="flex justify-between text-emerald-700 pt-1.5">
                  <span>Coupon ({order.couponCode})</span>
                  <span className="font-mono">- {formatPaise(order.couponDiscountPaise)}</span>
                </div>
              ) : null}

              {order.taxPaise > 0 ? (
                <div className="flex justify-between text-[#4B5563] pt-1.5">
                  <span>GST (Tax)</span>
                  <span className="font-mono">+ {formatPaise(order.taxPaise)}</span>
                </div>
              ) : null}

              <div className="flex justify-between text-[#4B5563] pt-1.5">
                <span>Delivery Charge</span>
                {order.shippingPaise > 0 ? (
                  <span className="font-mono">{formatPaise(order.shippingPaise)}</span>
                ) : (
                  <span className="text-emerald-700 font-bold uppercase">Free</span>
                )}
              </div>

              <div className="flex justify-between text-sm font-black text-[#111827] pt-2.5">
                <span>Total Paid</span>
                <span className="font-mono text-base text-lime-dark">
                  {formatPaise(order.totalPaise)}
                </span>
              </div>
            </div>

            <div className="pt-2 border-t border-[#F3F4F6] flex items-center gap-2 text-[11px] text-[#6B7280]">
              <CreditCard className="size-3.5 text-emerald-600" />
              <span>
                Payment Mode:{" "}
                {order.status === "REFUNDED"
                  ? "Refunded"
                  : order.status === "CANCELLED"
                    ? "Cancelled"
                    : order.channel === "POS"
                      ? "In-Store POS"
                      : "Online (Razorpay)"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

