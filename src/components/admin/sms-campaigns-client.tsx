"use client";

import * as React from "react";
import {
  Send,
  Users,
  Repeat,
  ShoppingBag,
  CheckSquare,
  Square,
  Sparkles,
  Tag,
  MessageSquare,
  Search,
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
} from "lucide-react";

import { formatPaise } from "@/lib/pricing/money";
import { useToast } from "@/components/ui/toast";

export type CampaignCustomer = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  orderCount: number;
  totalSpentPaise: number;
};

export type CampaignProduct = {
  id: string;
  name: string;
  slug: string;
  minPricePaise: number;
  maxMrpPaise: number;
};

export type CampaignOffer = {
  id: string;
  title: string;
  slug: string;
  code: string | null;
  discountLabel: string;
};

type CampaignLog = {
  id: string;
  customerName: string;
  to: string;
  title: string;
  message: string;
  audienceType: string;
  status: string;
  error: string | null;
  sentAt: string | null;
  createdAt: string;
};

type AudienceType = "all" | "repeat" | "ordered" | "selected";

export function SmsCampaignsClient({
  customers,
  recentProducts,
  activeOffers,
  isSmsPaused,
  storeUrl,
}: {
  customers: CampaignCustomer[];
  recentProducts: CampaignProduct[];
  activeOffers: CampaignOffer[];
  isSmsPaused: boolean;
  storeUrl: string;
}) {
  const { toast } = useToast();
  const initialCleanUrl = storeUrl.replace(/\/+$/, "");
  const [linkBaseUrl, setLinkBaseUrl] = React.useState(initialCleanUrl);

  const cleanStoreUrl = linkBaseUrl.trim().replace(/\/+$/, "") || initialCleanUrl;

  const [title, setTitle] = React.useState("Fresh Tirupur Arrivals");
  const [message, setMessage] = React.useState(
    `Hi {name}, fresh Tirupur styles just landed at GM Garments!\n\nExplore our latest collection: ${initialCleanUrl}/products`,
  );

  React.useEffect(() => {
    if (
      typeof window !== "undefined" &&
      !window.location.hostname.includes("localhost") &&
      window.location.hostname !== "127.0.0.1"
    ) {
      const originUrl = window.location.origin.replace(/\/+$/, "");
      setLinkBaseUrl(originUrl);
      setMessage((prev) =>
        prev.includes(`${initialCleanUrl}/products`)
          ? prev.replace(`${initialCleanUrl}/products`, `${originUrl}/products`)
          : prev,
      );
    }
  }, [initialCleanUrl]);
  const [audienceType, setAudienceType] = React.useState<AudienceType>("all");
  const [minOrders, setMinOrders] = React.useState<number>(2);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [customerSearch, setCustomerSearch] = React.useState("");

  const [selectedProductIds, setSelectedProductIds] = React.useState<Set<string>>(new Set());
  const [productSearch, setProductSearch] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [logs, setLogs] = React.useState<CampaignLog[]>([]);
  const [loadingLogs, setLoadingLogs] = React.useState(true);

  const loadLogs = React.useCallback(async () => {
    setLoadingLogs(true);
    try {
      const res = await fetch("/api/admin/campaigns/sms", { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.ok) {
        setLogs(json.data.logs || []);
      }
    } catch {
      // ignore
    } finally {
      setLoadingLogs(false);
    }
  }, []);

  React.useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const filteredCustomers = React.useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.email && c.email.toLowerCase().includes(q)),
    );
  }, [customers, customerSearch]);

  const targetRecipients = React.useMemo(() => {
    if (audienceType === "all") return customers;
    if (audienceType === "ordered") return customers.filter((c) => c.orderCount >= 1);
    if (audienceType === "repeat") return customers.filter((c) => c.orderCount >= minOrders);
    return customers.filter((c) => selectedIds.has(c.id));
  }, [customers, audienceType, minOrders, selectedIds]);

  const toggleCustomer = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const filteredProducts = React.useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return recentProducts;
    return recentProducts.filter((p) => p.name.toLowerCase().includes(q));
  }, [recentProducts, productSearch]);

  const buildProductsMessage = React.useCallback(
    (ids: Set<string>, baseOverride?: string) => {
      const base = (baseOverride ?? cleanStoreUrl).trim().replace(/\/+$/, "");
      const chosen = recentProducts.filter((p) => ids.has(p.id));
      if (chosen.length === 0) {
        setTitle("Fresh Tirupur Arrivals");
        setMessage(
          `Hi {name}, fresh Tirupur styles just landed at GM Garments!\n\nExplore our latest collection: ${base}/products`,
        );
        return;
      }

      const bulletLines = chosen.map((prod) => {
        const off =
          prod.maxMrpPaise > prod.minPricePaise
            ? Math.round(((prod.maxMrpPaise - prod.minPricePaise) / prod.maxMrpPaise) * 100)
            : 0;
        const priceText = formatPaise(prod.minPricePaise);
        return `• ${prod.name} — ${priceText}${off > 0 ? ` (${off}% off)` : ""}\n  ${base}/products/${prod.slug}`;
      });

      const formatted = `Hi {name}, fresh arrivals just dropped at GM Garments:\n\n${bulletLines.join("\n")}`;
      setTitle(
        chosen.length === 1
          ? `New Arrival: ${chosen[0]!.name}`
          : `New Arrivals (${chosen.length} Products)`,
      );
      setMessage(formatted.slice(0, 900));
    },
    [recentProducts, cleanStoreUrl],
  );

  const toggleProduct = (id: string) => {
    setSelectedProductIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      buildProductsMessage(next);
      return next;
    });
  };

  const insertSelectedProducts = () => {
    buildProductsMessage(selectedProductIds);
  };

  const insertOfferSnippet = (offer: CampaignOffer) => {
    const codeText = offer.code ? ` (Use code: ${offer.code})` : "";
    const snippet = `\n\nSpecial Offer: ${offer.title}${codeText}\nView offer: ${cleanStoreUrl}/offers/${offer.slug}`;
    if (!title.trim() || title === "Fresh Tirupur Arrivals") {
      setTitle(offer.title);
    }
    setMessage((prev) => `${prev.trim()}${snippet}`.slice(0, 900));
  };

  const applyTemplate = (preset: "arrivals" | "vip" | "offer") => {
    if (preset === "arrivals") {
      setTitle("Fresh Tirupur Arrivals");
      setMessage(
        `Hi {name}, fresh Tirupur styles just landed at GM Garments!\n\nSee what's new: ${cleanStoreUrl}/products`,
      );
    } else if (preset === "vip") {
      setTitle("Thank You Gift for You");
      setMessage(
        `Hi {name}, thank you for shopping with GM Garments! Enjoy early access to our newest surplus collection: ${cleanStoreUrl}/products`,
      );
    } else {
      setTitle("Limited-Time Store Offer");
      setMessage(
        `Hi {name}, enjoy special savings on export-quality apparel at GM Garments today.\n\nBrowse offers: ${cleanStoreUrl}/offers`,
      );
    }
  };

  const handleSendCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (targetRecipients.length === 0) {
      toast({ title: "No customers match the selected audience.", variant: "error" });
      return;
    }

    setSending(true);
    try {
      const res = await fetch("/api/admin/campaigns/sms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          message: message.trim(),
          audienceType,
          minOrders,
          customerIds: audienceType === "selected" ? Array.from(selectedIds) : [],
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error?.message || "Failed to send SMS campaign");
      }

      const d = json.data;
      toast({
        title: d.simulated
          ? `Campaign logged for ${d.sentCount} customer(s) (SMS gateway paused)`
          : `SMS Campaign sent to ${d.sentCount} customer(s)!`,
        description: d.gatewayError ? `Gateway note: ${d.gatewayError}` : undefined,
        variant: d.failedCount > 0 && d.sentCount === 0 ? "error" : "success",
      });
      loadLogs();
    } catch (err: any) {
      toast({ title: err.message || "Failed to dispatch campaign", variant: "error" });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-ink flex items-center gap-2">
            <MessageSquare className="size-5 text-gold-dark" />
            <span>SMS Marketing Campaigns</span>
          </h1>
          <p className="text-xs text-muted">
            Broadcast newly added products and special offers to all, repeat, or selective customers via SMS.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold">
          <span className={`size-2 rounded-full ${isSmsPaused ? "bg-amber-500" : "bg-green-500"}`} />
          <span>{isSmsPaused ? "SMS Gateway Paused (Test/Log Mode)" : "Fast2SMS Live"}</span>
        </div>
      </div>

      {isSmsPaused && (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
          <AlertTriangle className="size-4 shrink-0 text-amber-600 mt-0.5" />
          <div>
            <strong>PAUSE_OTP_SMS is enabled in .env</strong> — Campaigns will be recorded in Delivery History without calling Fast2SMS or spending SMS credits. Set <code className="font-mono">PAUSE_OTP_SMS=&quot;false&quot;</code> to send live SMS messages.
          </div>
        </div>
      )}

      <form onSubmit={handleSendCampaign} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Audience Targeting (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded border border-line bg-surface p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-2">
              <h2 className="text-sm font-bold text-ink">1. Target Audience</h2>
              <span className="rounded-full bg-gold/15 px-2.5 py-0.5 text-[11px] font-bold text-gold-dark">
                {targetRecipients.length} Recipient{targetRecipients.length === 1 ? "" : "s"}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => setAudienceType("all")}
                className={`flex items-center justify-between rounded-lg border p-3 text-left text-xs transition-colors ${
                  audienceType === "all"
                    ? "border-gold bg-amber-50/70 font-bold text-ink"
                    : "border-line bg-page text-ink hover:bg-cream/40"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Users className="size-4 text-gold-dark" />
                  <div>
                    <p>All Registered Customers</p>
                    <p className="text-[11px] font-normal text-muted">Every active shopper with a phone number</p>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold">{customers.length}</span>
              </button>

              <button
                type="button"
                onClick={() => setAudienceType("repeat")}
                className={`flex items-center justify-between rounded-lg border p-3 text-left text-xs transition-colors ${
                  audienceType === "repeat"
                    ? "border-gold bg-amber-50/70 font-bold text-ink"
                    : "border-line bg-page text-ink hover:bg-cream/40"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Repeat className="size-4 text-blue-600" />
                  <div>
                    <p>Repeat / Multi-Order Customers</p>
                    <p className="text-[11px] font-normal text-muted">Loyal buyers with multiple orders</p>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold">
                  {customers.filter((c) => c.orderCount >= minOrders).length}
                </span>
              </button>

              {audienceType === "repeat" && (
                <div className="flex items-center justify-between rounded border border-line bg-page px-3 py-2 text-xs">
                  <span className="text-muted font-medium">Minimum completed orders:</span>
                  <select
                    value={minOrders}
                    onChange={(e) => setMinOrders(Number(e.target.value))}
                    className="rounded border border-line bg-surface px-2 py-1 text-xs font-bold text-ink"
                  >
                    <option value={2}>2+ Orders</option>
                    <option value={3}>3+ Orders</option>
                    <option value={5}>5+ Orders</option>
                  </select>
                </div>
              )}

              <button
                type="button"
                onClick={() => setAudienceType("ordered")}
                className={`flex items-center justify-between rounded-lg border p-3 text-left text-xs transition-colors ${
                  audienceType === "ordered"
                    ? "border-gold bg-amber-50/70 font-bold text-ink"
                    : "border-line bg-page text-ink hover:bg-cream/40"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <ShoppingBag className="size-4 text-green-600" />
                  <div>
                    <p>Customers with Order History</p>
                    <p className="text-[11px] font-normal text-muted">Anyone who has placed at least 1 order</p>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold">
                  {customers.filter((c) => c.orderCount >= 1).length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setAudienceType("selected")}
                className={`flex items-center justify-between rounded-lg border p-3 text-left text-xs transition-colors ${
                  audienceType === "selected"
                    ? "border-gold bg-amber-50/70 font-bold text-ink"
                    : "border-line bg-page text-ink hover:bg-cream/40"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <CheckSquare className="size-4 text-purple-600" />
                  <div>
                    <p>Selective Customers</p>
                    <p className="text-[11px] font-normal text-muted">Hand-pick specific customers below</p>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold">{selectedIds.size}</span>
              </button>
            </div>

            {audienceType === "selected" && (
              <div className="space-y-2 pt-2 border-t border-line">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
                  <input
                    type="text"
                    placeholder="Filter customers by name or phone..."
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    className="min-h-8 w-full rounded border border-line bg-page pl-8 pr-3 text-xs text-ink focus:border-gold focus:outline-none"
                  />
                </div>
                <div className="max-h-56 overflow-y-auto divide-y divide-line rounded border border-line bg-page">
                  {filteredCustomers.length === 0 ? (
                    <p className="p-3 text-center text-xs text-muted">No matching customers</p>
                  ) : (
                    filteredCustomers.map((c) => {
                      const checked = selectedIds.has(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => toggleCustomer(c.id)}
                          className="flex w-full items-center justify-between p-2.5 text-left text-xs hover:bg-surface transition-colors"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {checked ? (
                              <CheckSquare className="size-4 text-gold-dark shrink-0" />
                            ) : (
                              <Square className="size-4 text-muted shrink-0" />
                            )}
                            <div className="truncate">
                              <p className="font-semibold text-ink truncate">{c.name}</p>
                              <p className="text-[10px] text-muted">{c.phone}</p>
                            </div>
                          </div>
                          <span className="shrink-0 rounded bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-muted border border-line">
                            {c.orderCount} orders
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Message Composer & Product/Offer Pickers (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded border border-line bg-surface p-5 shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-ink border-b border-line pb-2">
              2. Compose Campaign Message
            </h2>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Campaign Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="min-h-9 w-full rounded border border-line bg-page px-3 text-xs text-ink focus:border-gold focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                Store Base URL (for clickable SMS links)
              </label>
              <input
                type="url"
                value={linkBaseUrl}
                onChange={(e) => {
                  const nextUrl = e.target.value;
                  setLinkBaseUrl(nextUrl);
                  if (selectedProductIds.size > 0) {
                    buildProductsMessage(selectedProductIds, nextUrl);
                  }
                }}
                placeholder="https://yourstore.com"
                className="min-h-9 w-full rounded border border-line bg-page px-3 text-xs text-ink focus:border-gold focus:outline-none"
              />
              {(linkBaseUrl.includes("localhost") || linkBaseUrl.includes("127.0.0.1")) && (
                <p className="mt-1 text-[11px] text-amber-700 font-medium">
                  Mobile SMS apps do not make <code className="font-mono">localhost</code> links clickable. Enter your <code className="font-mono">https://</code> live domain or ngrok URL above.
                </p>
              )}
            </div>

            {/* Quick Insert Multiple Products & Offers */}
            <div className="space-y-3">
              <div className="rounded border border-line bg-page p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-bold text-ink flex items-center gap-1.5">
                    <Sparkles className="size-3.5 text-gold-dark" />
                    <span>Select Multiple Products ({selectedProductIds.size} selected)</span>
                  </p>
                  <div className="flex items-center gap-2">
                    {selectedProductIds.size > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const empty = new Set<string>();
                          setSelectedProductIds(empty);
                          buildProductsMessage(empty);
                        }}
                        className="text-[11px] font-semibold text-muted hover:text-ink"
                      >
                        Clear
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={selectedProductIds.size === 0}
                      onClick={insertSelectedProducts}
                      className="rounded bg-charcoal px-2.5 py-1 text-[11px] font-bold text-white hover:bg-black disabled:opacity-40 cursor-pointer"
                    >
                      Insert Selected ({selectedProductIds.size})
                    </button>
                  </div>
                </div>

                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
                  <input
                    type="text"
                    placeholder="Search products to include..."
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    className="min-h-8 w-full rounded border border-line bg-surface pl-8 pr-3 text-xs text-ink focus:border-gold focus:outline-none"
                  />
                </div>

                <div className="max-h-40 overflow-y-auto divide-y divide-line rounded border border-line bg-surface">
                  {filteredProducts.map((p) => {
                    const checked = selectedProductIds.has(p.id);
                    const off =
                      p.maxMrpPaise > p.minPricePaise
                        ? Math.round(((p.maxMrpPaise - p.minPricePaise) / p.maxMrpPaise) * 100)
                        : 0;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => toggleProduct(p.id)}
                        className="flex w-full items-center justify-between px-2.5 py-2 text-left text-xs hover:bg-page transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {checked ? (
                            <CheckSquare className="size-4 text-gold-dark shrink-0" />
                          ) : (
                            <Square className="size-4 text-muted shrink-0" />
                          )}
                          <span className="font-medium text-ink truncate">{p.name}</span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="font-bold text-ink">{formatPaise(p.minPricePaise)}</span>
                          {off > 0 && (
                            <span className="rounded bg-green-100 px-1.5 py-0.5 text-[10px] font-bold text-green-800">
                              {off}% OFF
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded border border-line bg-page p-3 space-y-2">
                <p className="text-[11px] font-bold text-ink flex items-center gap-1.5">
                  <Tag className="size-3.5 text-gold-dark" />
                  <span>Insert Active Offer / Coupon</span>
                </p>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const off = activeOffers.find((o) => o.id === e.target.value);
                    if (off) insertOfferSnippet(off);
                    e.target.value = "";
                  }}
                  className="min-h-8 w-full rounded border border-line bg-surface px-2 text-xs text-ink"
                >
                  <option value="">Select active offer...</option>
                  {activeOffers.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.title} ({o.discountLabel})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label className="text-xs font-semibold text-ink">SMS Message Text</label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => applyTemplate("arrivals")}
                    className="rounded border border-line bg-page px-2 py-0.5 text-[10px] font-semibold text-ink hover:bg-cream"
                  >
                    New Arrivals
                  </button>
                  <button
                    type="button"
                    onClick={() => applyTemplate("vip")}
                    className="rounded border border-line bg-page px-2 py-0.5 text-[10px] font-semibold text-ink hover:bg-cream"
                  >
                    VIP Repeat
                  </button>
                  <button
                    type="button"
                    onClick={() => applyTemplate("offer")}
                    className="rounded border border-line bg-page px-2 py-0.5 text-[10px] font-semibold text-ink hover:bg-cream"
                  >
                    Offer Alert
                  </button>
                  <span className="text-[11px] text-muted ml-1">
                    {message.length}/900 ({Math.max(1, Math.ceil(message.length / 160))} SMS)
                  </span>
                </div>
              </div>
              <textarea
                rows={6}
                value={message}
                onChange={(e) => setMessage(e.target.value.slice(0, 900))}
                required
                placeholder="Write your promotional SMS message..."
                className="w-full rounded border border-line bg-page p-3 text-xs text-ink focus:border-gold focus:outline-none"
              />
              <p className="mt-1 text-[10px] text-muted">
                Tip: Use <code className="font-mono font-semibold text-ink">{"{name}"}</code> to greet each customer by name. Single clean links reduce Truecaller spam flags; for branded sender ID (instead of a numeric ID like 59039465), register a DLT Sender ID on Fast2SMS.
              </p>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-line">
              <p className="text-xs text-muted">
                Ready to send to <strong className="text-ink">{targetRecipients.length}</strong> customer(s)
              </p>
              <button
                type="submit"
                disabled={sending || targetRecipients.length === 0}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-primary px-5 text-xs font-bold text-charcoal hover:bg-primary-dark transition-colors disabled:opacity-50 cursor-pointer"
              >
                {sending ? <RefreshCw className="size-4 animate-spin" /> : <Send className="size-4" />}
                <span>{sending ? "Sending..." : `Send SMS Campaign (${targetRecipients.length})`}</span>
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Campaign Delivery History */}
      <div className="rounded border border-line bg-surface p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-line pb-2">
          <h2 className="text-sm font-bold text-ink">Recent SMS Campaign Deliveries</h2>
          <button
            type="button"
            onClick={loadLogs}
            className="text-xs font-semibold text-gold-dark hover:underline"
          >
            Refresh
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-line text-[11px] uppercase tracking-wider text-muted">
                <th className="p-2.5">Campaign</th>
                <th className="p-2.5">Recipient</th>
                <th className="p-2.5">Audience</th>
                <th className="p-2.5">Message</th>
                <th className="p-2.5 text-center">Status</th>
                <th className="p-2.5 text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loadingLogs ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-muted">
                    Loading campaign logs...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-muted">
                    No SMS campaigns dispatched yet.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-page/50">
                    <td className="p-2.5 font-bold text-ink">{log.title}</td>
                    <td className="p-2.5">
                      <p className="font-semibold text-ink">{log.customerName}</p>
                      <p className="font-mono text-[10px] text-muted">{log.to}</p>
                    </td>
                    <td className="p-2.5 capitalize text-muted">{log.audienceType}</td>
                    <td className="p-2.5 max-w-xs truncate text-muted" title={log.message}>
                      {log.message}
                    </td>
                    <td className="p-2.5 text-center">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          log.status === "SENT"
                            ? "bg-green-100 text-green-800"
                            : log.status === "FAILED"
                            ? "bg-red-100 text-red-700"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {log.status === "SENT" ? <CheckCircle2 className="size-3" /> : <Clock className="size-3" />}
                        {log.status}
                      </span>
                    </td>
                    <td className="p-2.5 text-right text-muted whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

