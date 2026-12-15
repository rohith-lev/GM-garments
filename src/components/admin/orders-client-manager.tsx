"use client";

import * as React from "react";
import Image from "next/image";
import {
  Package,
  Truck,
  CheckCircle2,
  Clock,
  XCircle,
  Search,
  RefreshCw,
  ExternalLink,
  ChevronRight,
  MapPin,
  Phone,
  User,
  CreditCard,
  X,
  Send,
  AlertCircle,
  FileText,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils/cn";
import { formatPaise } from "@/lib/pricing/money";
import { ThermalInvoiceButton } from "@/components/orders/thermal-invoice-button";
import type { OrderStatus } from "@prisma/client";

export interface OrderItemData {
  id: string;
  productId?: string | null;
  variantId?: string | null;
  name: string;
  sku: string;
  size?: string | null;
  colorName?: string | null;
  quantity: number;
  pricePaise: number;
  mrpPaise: number;
  totalPaise: number;
  imageUrl: string | null;
}

export interface OrderData {
  id: string;
  number: string;
  channel?: "WEB" | "POS" | string;
  status: OrderStatus;
  currency: string;
  totalPaise: number;
  subtotalPaise: number;
  itemDiscountPaise: number;
  couponDiscountPaise: number;
  shippingPaise: number;
  taxPaise?: number;
  cgstPaise?: number;
  sgstPaise?: number;
  billedBy?: { id: string; name: string | null } | null;
  section?: { id: string; name: string; code: string } | null;
  terminal?: { id: string; name: string; code: string } | null;
  couponCode: string | null;
  email: string;
  phone: string;
  shippingAddress: any;
  carrier: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  cancelReason: string | null;
  internalNote: string | null;
  packedAt: string | Date | null;
  shippedAt: string | Date | null;
  deliveredAt: string | Date | null;
  cancelledAt: string | Date | null;
  createdAt: string | Date;
  items: OrderItemData[];
  user: {
    id: string;
    name: string | null;
    phone: string | null;
    email: string | null;
  };
  payments?: any[];
}

interface Props {
  initialOrders: OrderData[];
  initialOrderId?: string;
  initialSearch?: string;
}

export function OrdersClientManager({ initialOrders, initialOrderId, initialSearch }: Props) {
  const { toast } = useToast();
  const [orders, setOrders] = React.useState<OrderData[]>(initialOrders);
  const [loading, setLoading] = React.useState(false);
  const [search, setSearch] = React.useState(initialSearch || "");
  const [statusFilter, setStatusFilter] = React.useState<string>("ALL");
  const [channelFilter, setChannelFilter] = React.useState<string>("ALL");
  const [selectedOrder, setSelectedOrder] = React.useState<OrderData | null>(null);

  // Modal Form State
  const [updating, setUpdating] = React.useState(false);
  const [newStatus, setNewStatus] = React.useState<string>("");
  const [carrier, setCarrier] = React.useState("");
  const [trackingNumber, setTrackingNumber] = React.useState("");
  const [internalNote, setInternalNote] = React.useState("");

  React.useEffect(() => {
    setOrders(initialOrders);
  }, [initialOrders]);

  const refreshOrders = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/orders", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load orders");
      const data = await res.json();
      if (data.ok && Array.isArray(data.data.orders)) {
        setOrders(data.data.orders);
        if (selectedOrder) {
          const fresh = data.data.orders.find((o: OrderData) => o.id === selectedOrder.id);
          if (fresh) setSelectedOrder(fresh);
        }
      }
    } catch (err: any) {
      toast({ title: err.message || "Failed to refresh", variant: "error" });
    } finally {
      setLoading(false);
    }
  }, [selectedOrder, toast]);

  React.useEffect(() => {
    const onNewOrder = () => {
      refreshOrders();
    };
    window.addEventListener("gm:new-order", onNewOrder);
    return () => window.removeEventListener("gm:new-order", onNewOrder);
  }, [refreshOrders]);

  const openOrderModal = React.useCallback((order: OrderData) => {
    setSelectedOrder(order);
    setNewStatus(order.status);
    setCarrier(order.carrier || "Delhivery");
    setTrackingNumber(order.trackingNumber || "");
    setInternalNote(order.internalNote || "");
  }, []);

  const openOrderById = React.useCallback(
    async (orderId: string) => {
      const local = orders.find((o) => o.id === orderId);
      if (local) {
        openOrderModal(local);
        return;
      }
      try {
        const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, { cache: "no-store" });
        if (!res.ok) return;
        const json = await res.json();
        if (json?.ok && json?.data?.order) {
          openOrderModal(json.data.order);
        }
      } catch {}
    },
    [orders, openOrderModal],
  );

  React.useEffect(() => {
    if (initialOrderId) {
      openOrderById(initialOrderId);
    }
  }, [initialOrderId, openOrderById]);

  React.useEffect(() => {
    const onOpenOrder = (e: Event) => {
      const orderId = (e as CustomEvent<string>).detail;
      if (orderId) openOrderById(orderId);
    };
    window.addEventListener("gm:open-order", onOpenOrder);
    return () => window.removeEventListener("gm:open-order", onOpenOrder);
  }, [openOrderById]);

  const handleUpdateStatus = async (overrideStatus?: string) => {
    if (!selectedOrder) return;
    setUpdating(true);
    const targetStatus = (overrideStatus || newStatus || selectedOrder.status) as OrderStatus;

    try {
      const payload: any = {
        status: targetStatus,
        carrier: carrier.trim() || null,
        trackingNumber: trackingNumber.trim() || null,
        internalNote: internalNote.trim() || null,
      };

      const res = await fetch(`/api/admin/orders/${selectedOrder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error?.message || "Failed to update order");

      const freshOrder: OrderData = data.data.order;
      setSelectedOrder(freshOrder);
      setNewStatus(freshOrder.status);
      setCarrier(freshOrder.carrier || "Delhivery");
      setTrackingNumber(freshOrder.trackingNumber || "");
      setInternalNote(freshOrder.internalNote || "");

      // Immediately reflect updated order in table without waiting
      setOrders((prev) =>
        prev.map((o) => (o.id === freshOrder.id ? freshOrder : o))
      );

      toast({
        title: `Order ${selectedOrder.number} updated to ${targetStatus}!`,
        variant: "success",
      });

      await refreshOrders();
    } catch (err: any) {
      toast({ title: err.message || "Update failed", variant: "error" });
    } finally {
      setUpdating(false);
    }
  };

  const filteredOrders = React.useMemo(() => {
    return orders.filter((o) => {
      const matchesStatus =
        statusFilter === "ALL"
          ? o.status !== "PENDING_PAYMENT"
          : o.status === statusFilter;
      const matchesChannel =
        channelFilter === "ALL" || (o.channel || "WEB") === channelFilter;
      const s = search.toLowerCase().trim();
      const matchesSearch =
        !s ||
        o.number.toLowerCase().includes(s) ||
        o.phone.toLowerCase().includes(s) ||
        (o.user.name && o.user.name.toLowerCase().includes(s)) ||
        (o.billedBy?.name && o.billedBy.name.toLowerCase().includes(s)) ||
        (o.trackingNumber && o.trackingNumber.toLowerCase().includes(s));
      return matchesStatus && matchesChannel && matchesSearch;
    });
  }, [orders, statusFilter, channelFilter, search]);

  const totalCount = orders.filter((o) => o.status !== "PENDING_PAYMENT").length;
  const toProcessCount = orders.filter((o) => o.status === "PAID" || o.status === "PACKED").length;
  const inTransitCount = orders.filter((o) => o.status === "SHIPPED" || o.status === "OUT_FOR_DELIVERY").length;
  const deliveredCount = orders.filter((o) => o.status === "DELIVERED").length;

  const renderStatusBadge = (status: string, channel?: string) => {
    switch (status) {
      case "PAID":
        if (channel === "POS") {
          return (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 text-xs font-bold">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              <span>In-Store Billed</span>
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 text-xs font-bold">
            <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>Paid • Ready to Pack</span>
          </span>
        );
      case "PACKED":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 px-2.5 py-0.5 text-xs font-bold">
            <Package className="size-3 text-amber-600" />
            <span>Packed • Ready to Ship</span>
          </span>
        );
      case "SHIPPED":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-0.5 text-xs font-bold">
            <Truck className="size-3 text-blue-600" />
            <span>Shipped / In Transit</span>
          </span>
        );
      case "OUT_FOR_DELIVERY":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 px-2.5 py-0.5 text-xs font-bold">
            <Truck className="size-3 text-purple-600" />
            <span>Out for Delivery</span>
          </span>
        );
      case "DELIVERED":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 px-2.5 py-0.5 text-xs font-bold">
            <CheckCircle2 className="size-3 text-emerald-600" />
            <span>Delivered</span>
          </span>
        );
      case "CANCELLED":
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 text-red-700 border border-red-200 px-2.5 py-0.5 text-xs font-bold">
            <XCircle className="size-3 text-red-600" />
            <span>Cancelled</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 text-gray-700 border border-gray-200 px-2.5 py-0.5 text-xs font-semibold">
            <Clock className="size-3 text-gray-500" />
            <span>{status}</span>
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* ─── Header ──────────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-line pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-ink tracking-tight font-serif">
              Orders &amp; Fulfillment
            </h1>
            <span className="rounded-full bg-gold/15 px-2.5 py-0.5 text-xs font-bold text-gold-dark border border-gold/30">
              Live Tracker
            </span>
          </div>
          <p className="text-xs text-muted mt-1">
            Track customer orders, generate shipping labels with carriers (Delhivery, BlueDart, DTDC), update AWB tracking, and manage fulfillment.
          </p>
        </div>

        <button
          type="button"
          onClick={refreshOrders}
          disabled={loading}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-xs font-bold text-ink hover:border-gold hover:text-gold-dark transition-colors shadow-2xs self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw className={cn("size-3.5", loading && "animate-spin")} />
          <span>Refresh Orders</span>
        </button>
      </div>

      {/* ─── Metric Cards ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-line bg-surface p-4 shadow-2xs">
          <p className="text-xs font-medium text-muted">Total Orders</p>
          <p className="mt-1 text-2xl font-black text-ink">{totalCount}</p>
          <p className="mt-0.5 text-[11px] text-muted">Across all channels</p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4 shadow-2xs">
          <p className="text-xs font-medium text-muted">To Pack &amp; Ship</p>
          <p className="mt-1 text-2xl font-black text-amber-600">{toProcessCount}</p>
          <p className="mt-0.5 text-[11px] text-muted">Awaiting dispatch</p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4 shadow-2xs">
          <p className="text-xs font-medium text-muted">In Transit</p>
          <p className="mt-1 text-2xl font-black text-blue-600">{inTransitCount}</p>
          <p className="mt-0.5 text-[11px] text-muted">Shipped &amp; out for delivery</p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4 shadow-2xs">
          <p className="text-xs font-medium text-muted">Delivered</p>
          <p className="mt-1 text-2xl font-black text-success">{deliveredCount}</p>
          <p className="mt-0.5 text-[11px] text-muted">Fulfilled successfully</p>
        </div>
      </div>

      {/* ─── Filters & Search ─────────────────────────────────────────────── */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-line bg-surface p-3 shadow-2xs">
        {/* Status Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none]">
          {[
            { id: "ALL", label: "All Orders" },
            { id: "PAID", label: "New (Paid)" },
            { id: "PACKED", label: "Packed" },
            { id: "SHIPPED", label: "Shipped" },
            { id: "OUT_FOR_DELIVERY", label: "Out for Delivery" },
            { id: "DELIVERED", label: "Delivered" },
            { id: "CANCELLED", label: "Cancelled" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors shrink-0 cursor-pointer",
                statusFilter === tab.id
                  ? "bg-primary text-charcoal shadow-2xs font-bold"
                  : "text-muted hover:text-ink hover:bg-page"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Channel + Search */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border border-line bg-page p-0.5 text-[11px] font-semibold">
            {(["ALL", "WEB", "POS"] as const).map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setChannelFilter(ch)}
                className={cn(
                  "rounded-md px-2.5 py-1 transition-colors cursor-pointer",
                  channelFilter === ch
                    ? "bg-charcoal text-white"
                    : "text-muted hover:text-ink",
                )}
              >
                {ch === "ALL" ? "All Channels" : ch}
              </button>
            ))}
          </div>

          <div className="relative min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted" />
            <input
              type="text"
              placeholder="Search Order #, phone, customer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 w-full rounded-lg border border-line bg-page pl-9 pr-3 text-xs text-ink focus:border-gold focus:outline-hidden"
            />
          </div>
        </div>
      </div>

      {/* ─── Orders Table ─────────────────────────────────────────────────── */}
      <div className="rounded-xl border border-line bg-surface shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-ink">
            <thead className="border-b border-line bg-page text-[11px] font-bold text-muted uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Order # &amp; Date</th>
                <th className="py-3 px-4">Customer Details</th>
                <th className="py-3 px-4">Items Summary</th>
                <th className="py-3 px-3 text-right">Total Amount</th>
                <th className="py-3 px-3 text-center">Fulfillment Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-muted">
                    No orders found matching the filter criteria.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => {
                  const addr = order.shippingAddress || {};
                  return (
                    <tr key={order.id} className="hover:bg-page/50 transition-colors">
                      {/* Order Number & Date */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <p className="font-mono font-bold text-ink text-xs">{order.number}</p>
                          <span
                            className={cn(
                              "rounded px-1.5 py-0.5 text-[9px] font-bold uppercase",
                              order.channel === "POS"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-sky-100 text-sky-800",
                            )}
                          >
                            {order.channel || "WEB"}
                          </span>
                        </div>
                        <p className="text-[11px] text-muted mt-0.5">
                          {new Date(order.createdAt).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                        {order.channel === "POS" && (order.billedBy?.name || order.section?.name) && (
                          <p className="text-[10px] text-muted mt-0.5">
                            {order.billedBy?.name ? `Billed by ${order.billedBy.name}` : ""}
                            {order.section?.name ? ` • ${order.section.name}` : ""}
                          </p>
                        )}
                      </td>

                      {/* Customer */}
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-ink">{order.user.name || addr.name || "Customer"}</p>
                        <p className="text-[11px] text-muted flex items-center gap-1 mt-0.5">
                          <Phone className="size-3 text-muted shrink-0" />
                          <span>{order.phone || addr.phone}</span>
                        </p>
                        <p className="text-[11px] text-muted flex items-center gap-1 mt-0.5">
                          <MapPin className="size-3 text-muted shrink-0" />
                          <span className="truncate max-w-[180px]">
                            {order.channel === "POS"
                              ? order.terminal?.name
                                ? `Counter: ${order.terminal.name}`
                                : "In-Store Counter"
                              : addr.city
                                ? `${addr.city}, ${addr.pincode || ""}`.replace(/,\s*$/, "")
                                : "—"}
                          </span>
                        </p>
                      </td>

                      {/* Items */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <div className="flex -space-x-2 overflow-hidden">
                            {order.items.slice(0, 3).map((item, idx) => (
                              <div
                                key={idx}
                                className="relative size-8 rounded-full border border-line bg-page overflow-hidden shrink-0 shadow-2xs"
                              >
                                <Image
                                  src={item.imageUrl || "/placeholder-product.svg"}
                                  alt={item.name}
                                  fill
                                  className="object-cover"
                                  sizes="32px"
                                />
                              </div>
                            ))}
                          </div>
                          <div>
                            <p className="font-semibold text-ink line-clamp-1 max-w-[200px]">
                              {order.items[0]?.name || "Garment Item"}
                            </p>
                            <p className="text-[10px] text-muted">
                              {order.items.length} {order.items.length === 1 ? "item" : "items"}
                              {order.items[0]?.size ? ` • Size: ${order.items[0].size}` : ""}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Total Amount */}
                      <td className="py-3.5 px-3 text-right">
                        <p className="font-mono font-bold text-ink text-sm">
                          {formatPaise(order.totalPaise)}
                        </p>
                        {order.channel === "POS" ? (
                          <span className="inline-block mt-0.5 text-[9px] font-bold text-amber-800 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200">
                            POS •{" "}
                            {order.payments && order.payments.length > 0
                              ? Array.from(
                                  new Set(
                                    order.payments.map((p) => (p.method || p.provider || "CASH").toUpperCase()),
                                  ),
                                ).join(" + ")
                              : "PAID"}
                          </span>
                        ) : (
                          <span className="inline-block mt-0.5 text-[9px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                            Prepaid • Razorpay
                          </span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-3 text-center">
                        {renderStatusBadge(order.status, order.channel)}
                        {order.carrier && order.trackingNumber && (
                          <p className="text-[10px] text-muted font-mono mt-1">
                            {order.carrier}: {order.trackingNumber}
                          </p>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => openOrderModal(order)}
                          className="inline-flex items-center gap-1 rounded-full border border-line bg-page px-3 py-1 text-xs font-bold text-ink hover:border-gold hover:text-gold-dark hover:bg-surface transition-all shadow-2xs cursor-pointer"
                        >
                          <span>{order.channel === "POS" ? "View Bill" : "Manage & Track"}</span>
                          <ChevronRight className="size-3.5 text-muted" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ─── Order Detail & Fulfillment Modal ────────────────────────────── */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl">
            {/* Modal Header */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-black text-ink font-mono">{selectedOrder.number}</h2>
                  {renderStatusBadge(selectedOrder.status, selectedOrder.channel)}
                </div>
                <p className="text-xs text-muted mt-0.5">
                  Placed on{" "}
                  {new Date(selectedOrder.createdAt).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <ThermalInvoiceButton
                  label="Print Bill (55mm / 80mm)"
                  order={{
                    number: selectedOrder.number,
                    createdAt: selectedOrder.createdAt,
                    status: selectedOrder.status,
                    paymentLabel: selectedOrder.payments?.[0]?.status || selectedOrder.status,
                    customerName: selectedOrder.shippingAddress?.name || selectedOrder.user?.name || "Customer",
                    customerPhone: selectedOrder.shippingAddress?.phone || selectedOrder.phone,
                    shippingAddressText: [
                      selectedOrder.shippingAddress?.street,
                      selectedOrder.shippingAddress?.city,
                      selectedOrder.shippingAddress?.state,
                      selectedOrder.shippingAddress?.pincode,
                    ]
                      .filter(Boolean)
                      .join(", "),
                    subtotalPaise: selectedOrder.subtotalPaise,
                    taxPaise:
                      (selectedOrder as any).taxPaise ??
                      Math.max(
                        0,
                        selectedOrder.totalPaise -
                          selectedOrder.subtotalPaise +
                          selectedOrder.couponDiscountPaise -
                          selectedOrder.shippingPaise,
                      ),
                    shippingPaise: selectedOrder.shippingPaise,
                    couponDiscountPaise: selectedOrder.couponDiscountPaise,
                    totalPaise: selectedOrder.totalPaise,
                    items: selectedOrder.items.map((it) => ({
                      productName: it.name,
                      variantLabel: [it.colorName, it.size].filter(Boolean).join(" / ") || null,
                      sku: it.sku,
                      quantity: it.quantity,
                      unitPricePaise: it.pricePaise,
                      totalPaise: it.totalPaise,
                    })),
                  }}
                />
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="text-muted hover:text-ink cursor-pointer"
                >
                  <X className="size-5" />
                </button>
              </div>
            </div>

            {/* Scrollable Modal Body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
            {selectedOrder.channel !== "POS" && (
              <>
            {/* Quick Action Stepper Button Strip */}
            <div className="rounded-xl border border-gold/30 bg-gold/5 p-4 space-y-3">
              <span className="text-xs font-bold text-gold-dark flex items-center gap-1.5 uppercase tracking-wider">
                <Truck className="size-3.5" />
                <span>Quick Fulfillment Workflow</span>
              </span>

              <div className="flex flex-wrap items-center gap-2">
                {selectedOrder.status === "PAID" && (
                  <button
                    type="button"
                    onClick={() => {
                      setNewStatus("PACKED");
                      handleUpdateStatus("PACKED");
                    }}
                    disabled={updating}
                    className="inline-flex items-center gap-1.5 rounded-full bg-amber-600 px-4 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-amber-700 transition-colors cursor-pointer"
                  >
                    <Package className="size-3.5" />
                    <span>{updating ? "Updating..." : "1-Click: Mark as Packed & Ready"}</span>
                  </button>
                )}

                {(selectedOrder.status === "PAID" || selectedOrder.status === "PACKED") && (
                  <button
                    type="button"
                    onClick={() => {
                      setNewStatus("SHIPPED");
                      handleUpdateStatus("SHIPPED");
                    }}
                    disabled={updating}
                    className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-4 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-blue-700 transition-colors cursor-pointer"
                  >
                    <Truck className="size-3.5" />
                    <span>{updating ? "Updating..." : "1-Click: Dispatch & Mark Shipped"}</span>
                  </button>
                )}

                {selectedOrder.status === "SHIPPED" && (
                  <button
                    type="button"
                    onClick={() => {
                      setNewStatus("OUT_FOR_DELIVERY");
                      handleUpdateStatus("OUT_FOR_DELIVERY");
                    }}
                    disabled={updating}
                    className="inline-flex items-center gap-1.5 rounded-full bg-purple-600 px-4 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-purple-700 transition-colors cursor-pointer"
                  >
                    <Truck className="size-3.5" />
                    <span>{updating ? "Updating..." : "Mark Out for Delivery"}</span>
                  </button>
                )}

                {(selectedOrder.status === "SHIPPED" || selectedOrder.status === "OUT_FOR_DELIVERY") && (
                  <button
                    type="button"
                    onClick={() => {
                      setNewStatus("DELIVERED");
                      handleUpdateStatus("DELIVERED");
                    }}
                    disabled={updating}
                    className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="size-3.5" />
                    <span>{updating ? "Updating..." : "Confirm Delivered to Customer"}</span>
                  </button>
                )}

                {selectedOrder.status !== "CANCELLED" && selectedOrder.status !== "DELIVERED" && (
                  <button
                    type="button"
                    onClick={() => {
                      setNewStatus("CANCELLED");
                      handleUpdateStatus("CANCELLED");
                    }}
                    disabled={updating}
                    className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100 transition-colors cursor-pointer ml-auto"
                  >
                    <XCircle className="size-3.5" />
                    <span>Cancel Order</span>
                  </button>
                )}
              </div>
            </div>

            {/* Courier & Tracking Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-line bg-page p-4">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  Target Order Status
                </label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="min-h-9 w-full rounded border border-line bg-surface px-3 text-xs text-ink font-semibold focus:border-gold focus:outline-hidden"
                >
                  <option value="PAID">Paid (Payment Verified)</option>
                  <option value="PACKED">Packed &amp; Ready in Tirupur</option>
                  <option value="SHIPPED">Shipped / In Transit</option>
                  <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
                  <option value="DELIVERED">Delivered</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  Logistics Courier / Carrier
                </label>
                <select
                  value={carrier}
                  onChange={(e) => setCarrier(e.target.value)}
                  className="min-h-9 w-full rounded border border-line bg-surface px-3 text-xs text-ink focus:border-gold focus:outline-hidden"
                >
                  <option value="Delhivery">Delhivery Express</option>
                  <option value="BlueDart">Blue Dart Aviation</option>
                  <option value="DTDC">DTDC Courier</option>
                  <option value="India Post">India Post (Speed Post)</option>
                  <option value="Shadowfax">Shadowfax</option>
                  <option value="Xpressbees">Xpressbees Logistics</option>
                  <option value="Local Delivery">Tirupur Local Hand Delivery</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-ink mb-1">
                  Tracking / AWB Number
                </label>
                <input
                  type="text"
                  placeholder="e.g. DEL789123456IN or BLUEDART-9928172"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  className="min-h-9 w-full rounded border border-line bg-surface px-3 text-xs text-ink font-mono focus:border-gold focus:outline-hidden"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-ink mb-1">
                  Internal Operations Note
                </label>
                <input
                  type="text"
                  placeholder="e.g. Dispatched via morning vehicle batch; invoice attached on outer packet."
                  value={internalNote}
                  onChange={(e) => setInternalNote(e.target.value)}
                  className="min-h-9 w-full rounded border border-line bg-surface px-3 text-xs text-ink focus:border-gold focus:outline-hidden"
                />
              </div>

              <div className="sm:col-span-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => handleUpdateStatus()}
                  disabled={updating}
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-charcoal text-white px-5 py-2 text-xs font-bold hover:bg-black transition-colors cursor-pointer shadow-xs"
                >
                  <Send className="size-3" />
                  <span>{updating ? "Saving..." : "Save Status & Courier Logistics"}</span>
                </button>
              </div>
            </div>
              </>
            )}

            {/* Order Items & Customer Address Columns */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Items Card */}
              <div className="rounded-xl border border-line bg-page p-4 space-y-3">
                <span className="text-xs font-bold text-ink flex items-center gap-1.5">
                  <Package className="size-3.5 text-gold-dark" />
                  <span>Ordered Items ({selectedOrder.items.length})</span>
                </span>
                <div className="divide-y divide-line/60">
                  {selectedOrder.items.map((it) => (
                    <div key={it.id} className="py-2.5 flex items-center gap-3">
                      <div className="relative size-10 rounded border border-line bg-surface overflow-hidden shrink-0">
                        <Image
                          src={it.imageUrl || "/placeholder-product.svg"}
                          alt={it.name}
                          fill
                          className="object-cover"
                          sizes="40px"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-ink truncate">{it.name}</p>
                        <p className="text-[11px] text-muted">
                          Qty: {it.quantity} {it.size ? `• Size: ${it.size}` : ""}
                        </p>
                      </div>
                      <p className="text-xs font-mono font-bold text-ink shrink-0">
                        {formatPaise(it.pricePaise * it.quantity)}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="border-t border-line pt-2 text-xs flex justify-between font-bold text-ink">
                  <span>Grand Total Paid:</span>
                  <span className="text-sm font-mono">{formatPaise(selectedOrder.totalPaise)}</span>
                </div>
              </div>

              {/* Delivery Address or POS Billing Details Card */}
              {selectedOrder.channel === "POS" ? (
                <div className="rounded-xl border border-line bg-page p-4 space-y-3">
                  <span className="text-xs font-bold text-ink flex items-center gap-1.5">
                    <FileText className="size-3.5 text-gold-dark" />
                    <span>POS Billing Details</span>
                  </span>
                  <div className="text-xs text-ink space-y-1.5">
                    <p className="font-bold">
                      {selectedOrder.user.name || selectedOrder.shippingAddress?.name || "Walk-in Customer"}
                    </p>
                    <p className="text-muted">
                      Phone: <span className="font-bold text-ink">{selectedOrder.phone}</span>
                    </p>
                    <p className="text-muted">
                      Counter: <span className="font-semibold text-ink">{selectedOrder.terminal?.name || "—"}</span>
                    </p>
                    <p className="text-muted">
                      Section: <span className="font-semibold text-ink">{selectedOrder.section?.name || "—"}</span>
                    </p>
                    <p className="text-muted">
                      Billed By: <span className="font-semibold text-ink">{selectedOrder.billedBy?.name || "Staff"}</span>
                    </p>
                    {(selectedOrder.cgstPaise !== undefined || selectedOrder.taxPaise !== undefined) && (
                      <p className="text-muted">
                        GST (CGST + SGST):{" "}
                        <span className="font-mono font-semibold text-ink">
                          {formatPaise(selectedOrder.cgstPaise ?? Math.floor((selectedOrder.taxPaise ?? 0) / 2), true)} +{" "}
                          {formatPaise(
                            selectedOrder.sgstPaise ??
                              ((selectedOrder.taxPaise ?? 0) - Math.floor((selectedOrder.taxPaise ?? 0) / 2)),
                            true,
                          )}
                        </span>
                      </p>
                    )}
                    {selectedOrder.internalNote && (
                      <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900">
                        {selectedOrder.internalNote}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-line bg-page p-4 space-y-3">
                  <span className="text-xs font-bold text-ink flex items-center gap-1.5">
                    <MapPin className="size-3.5 text-gold-dark" />
                    <span>Delivery Address</span>
                  </span>
                  {(() => {
                    const addr = selectedOrder.shippingAddress || {};
                    return (
                      <div className="text-xs text-ink space-y-1">
                        <p className="font-bold">{addr.name || selectedOrder.user.name}</p>
                        <p className="text-muted">{addr.street || "Address not provided"}</p>
                        <p className="text-muted">
                          {[addr.city, addr.state].filter(Boolean).join(", ") || "—"}
                          {addr.pincode ? (
                            <>
                              {" – "}
                              <span className="font-mono font-bold text-ink">{addr.pincode}</span>
                            </>
                          ) : null}
                        </p>
                        <p className="text-muted pt-1">
                          Phone: <span className="font-bold text-ink">{addr.phone || selectedOrder.phone}</span>
                        </p>
                        <p className="text-muted">Email: {selectedOrder.email}</p>
                      </div>
                    );
                  })()}

                  <div className="border-t border-line pt-3">
                    <span className="text-[11px] font-bold text-ink block mb-1">Customer Tracking Link:</span>
                    <a
                      href={`/account/orders/${selectedOrder.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-gold-dark hover:underline font-bold"
                    >
                      <span>View Customer Live Tracking Page</span>
                      <ExternalLink className="size-3" />
                    </a>
                  </div>
                </div>
              )}
            </div>

            </div>

            {/* Modal Footer */}
            <div className="flex shrink-0 justify-end border-t border-line px-5 py-3">
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="min-h-9 rounded-full border border-line bg-page px-5 text-xs font-semibold text-ink hover:bg-surface cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
