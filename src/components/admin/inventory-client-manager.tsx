"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Boxes,
  Search,
  Filter,
  RefreshCw,
  Plus,
  Minus,
  Check,
  AlertTriangle,
  XCircle,
  CheckCircle2,
  Download,
  ArrowUpDown,
  ExternalLink,
  Edit3,
  X,
  FileSpreadsheet,
} from "lucide-react";

import { useToast } from "@/components/ui/toast";
import { buildCsvDocument } from "@/lib/utils/csv";
import { formatPaise } from "@/lib/pricing/money";
import { cn } from "@/lib/utils/cn";

export interface InventoryItemData {
  id: string;
  variantId: string;
  productId: string;
  productName: string;
  productSlug: string;
  productStatus: string;
  categoryName: string;
  imagePublicId: string | null;
  sku: string;
  size: string | null;
  colorName: string | null;
  colorHex: string | null;
  pricePaise: number;
  mrpPaise: number;
  onHand: number;
  reserved: number;
  lowStockThreshold: number;
  updatedAt: string;
}

export interface InventoryStats {
  totalSkus: number;
  totalUnits: number;
  lowStockCount: number;
  outOfStockCount: number;
}

export interface CategoryOption {
  id: string;
  name: string;
}

interface InventoryClientManagerProps {
  initialItems: InventoryItemData[];
  initialStats: InventoryStats;
  categories: CategoryOption[];
  initialTotal: number;
  initialTotalPages: number;
}

export function InventoryClientManager({
  initialItems,
  initialStats,
  categories,
  initialTotal,
  initialTotalPages,
}: InventoryClientManagerProps) {
  const { toast } = useToast();

  const [items, setItems] = React.useState<InventoryItemData[]>(initialItems);
  const [stats, setStats] = React.useState<InventoryStats>(initialStats);
  const [loading, setLoading] = React.useState(false);

  // Filters
  const [search, setSearch] = React.useState("");
  const [selectedCategory, setSelectedCategory] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"ALL" | "LOW_STOCK" | "OUT_OF_STOCK" | "HEALTHY">("ALL");
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(initialTotalPages);
  const [totalCount, setTotalCount] = React.useState(initialTotal);

  // Quick Edit State (variantId -> value)
  const [editingStock, setEditingStock] = React.useState<Record<string, number>>({});
  const [savingId, setSavingId] = React.useState<string | null>(null);

  // Custom Note Adjustment Modal
  const [noteModalItem, setNoteModalItem] = React.useState<InventoryItemData | null>(null);
  const [modalQuantity, setModalQuantity] = React.useState<number>(0);
  const [modalMode, setModalMode] = React.useState<"SET" | "INCREMENT">("INCREMENT");
  const [modalNote, setModalNote] = React.useState("");
  const [modalSubmitting, setModalSubmitting] = React.useState(false);

  // Fetch items
  const fetchInventory = React.useCallback(
    async (targetPage = page) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        params.set("page", String(targetPage));
        params.set("perPage", "25");
        if (search.trim()) params.set("q", search.trim());
        if (selectedCategory) params.set("categoryId", selectedCategory);
        if (statusFilter !== "ALL") params.set("status", statusFilter);

        const res = await fetch(`/api/admin/inventory?${params.toString()}`);
        const json = await res.json();
        if (json.ok && json.data) {
          setItems(json.data.items);
          setStats(json.data.stats);
          setTotalPages(json.data.pagination.totalPages);
          setTotalCount(json.data.pagination.total);
          setPage(targetPage);
        }
      } catch (err) {
        toast({ title: "Failed to load inventory data", variant: "error" });
      } finally {
        setLoading(false);
      }
    },
    [page, search, selectedCategory, statusFilter, toast],
  );

  // Debounced search trigger
  React.useEffect(() => {
    const timer = setTimeout(() => {
      fetchInventory(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search, selectedCategory, statusFilter]);

  // Handle Quick Inline Update
  const handleInlineSave = async (item: InventoryItemData, targetOnHand: number) => {
    if (targetOnHand < 0) {
      toast({ title: "Stock cannot be negative", variant: "error" });
      return;
    }
    setSavingId(item.variantId);
    try {
      const res = await fetch("/api/admin/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          variantId: item.variantId,
          quantity: targetOnHand,
          mode: "SET",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error?.message || "Failed to update stock");
      }

      const prevOnHand = item.onHand;
      const nextOnHand = data.data.onHand as number;

      setItems((prev) =>
        prev.map((i) =>
          i.variantId === item.variantId
            ? { ...i, onHand: nextOnHand, updatedAt: data.data.updatedAt }
            : i,
        ),
      );
      setStats((prev) => {
        const wasOut = prevOnHand === 0 ? 1 : 0;
        const isOut = nextOnHand === 0 ? 1 : 0;
        const wasLow = prevOnHand > 0 && prevOnHand <= item.lowStockThreshold ? 1 : 0;
        const isLow = nextOnHand > 0 && nextOnHand <= item.lowStockThreshold ? 1 : 0;
        return {
          ...prev,
          totalUnits: Math.max(0, prev.totalUnits + (nextOnHand - prevOnHand)),
          outOfStockCount: Math.max(0, prev.outOfStockCount + (isOut - wasOut)),
          lowStockCount: Math.max(0, prev.lowStockCount + (isLow - wasLow)),
        };
      });

      // Clear inline edit state
      setEditingStock((prev) => {
        const next = { ...prev };
        delete next[item.variantId];
        return next;
      });

      toast({
        title: `Updated ${item.sku} to ${data.data.onHand} units`,
        variant: "success",
      });
    } catch (err: any) {
      toast({ title: err.message || "Failed to update", variant: "error" });
    } finally {
      setSavingId(null);
    }
  };

  // Handle Quick Delta (+5, +10, -1)
  const handleQuickDelta = async (item: InventoryItemData, delta: number) => {
    const nextOnHand = Math.max(0, item.onHand + delta);
    await handleInlineSave(item, nextOnHand);
  };

  // Handle Note Modal Submit
  const handleModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteModalItem) return;
    setModalSubmitting(true);
    try {
      const res = await fetch("/api/admin/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          variantId: noteModalItem.variantId,
          quantity: modalQuantity,
          mode: modalMode,
          note: modalNote.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error?.message || "Failed to adjust stock");
      }

      const prevOnHand = noteModalItem.onHand;
      const nextOnHand = data.data.onHand as number;

      setItems((prev) =>
        prev.map((i) =>
          i.variantId === noteModalItem.variantId
            ? { ...i, onHand: nextOnHand, updatedAt: data.data.updatedAt }
            : i,
        ),
      );
      setStats((prev) => {
        const wasOut = prevOnHand === 0 ? 1 : 0;
        const isOut = nextOnHand === 0 ? 1 : 0;
        const wasLow = prevOnHand > 0 && prevOnHand <= noteModalItem.lowStockThreshold ? 1 : 0;
        const isLow = nextOnHand > 0 && nextOnHand <= noteModalItem.lowStockThreshold ? 1 : 0;
        return {
          ...prev,
          totalUnits: Math.max(0, prev.totalUnits + (nextOnHand - prevOnHand)),
          outOfStockCount: Math.max(0, prev.outOfStockCount + (isOut - wasOut)),
          lowStockCount: Math.max(0, prev.lowStockCount + (isLow - wasLow)),
        };
      });

      toast({
        title: `Stock updated for ${noteModalItem.sku}`,
        description: `New on-hand balance: ${data.data.onHand} units`,
        variant: "success",
      });

      setNoteModalItem(null);
      setModalNote("");
      setModalQuantity(0);
    } catch (err: any) {
      toast({ title: err.message || "Adjustment failed", variant: "error" });
    } finally {
      setModalSubmitting(false);
    }
  };

  // Export CSV
  const handleExportCsv = () => {
    const headers = [
      "SKU",
      "Product Name",
      "Category",
      "Size",
      "Color",
      "Price (INR)",
      "Stock On Hand",
      "Reserved",
      "Threshold",
      "Stock Status",
      "Last Updated",
    ];

    const rows = items.map((i) => [
      i.sku,
      i.productName,
      i.categoryName,
      i.size || "-",
      i.colorName || "-",
      (i.pricePaise / 100).toFixed(2),
      i.onHand,
      i.reserved,
      i.lowStockThreshold,
      i.onHand === 0 ? "OUT_OF_STOCK" : i.onHand <= i.lowStockThreshold ? "LOW_STOCK" : "HEALTHY",
      new Date(i.updatedAt).toLocaleString("en-IN"),
    ]);

    const csvContent = buildCsvDocument(headers, rows);
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `gm_garments_inventory_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast({ title: "Inventory CSV downloaded", variant: "success" });
  };

  return (
    <div className="space-y-6">
      {/* ─── Top Header & Controls ────────────────────────────────────────── */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex size-2 rounded-full bg-emerald-500 animate-pulse" />
            <p className="text-xs font-bold uppercase tracking-wider text-muted">Warehouse Inventory Hub</p>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-ink">
            Stock & Inventory Management
          </h1>
          <p className="mt-0.5 text-xs text-muted">
            Track real-time garment variants on-hand, manage threshold alerts, and record physical warehouse adjustments.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:bg-page transition-colors shadow-xs"
          >
            <Download className="size-3.5 text-gold-dark" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => fetchInventory(page)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:bg-page transition-colors shadow-xs disabled:opacity-50"
          >
            <RefreshCw className={cn("size-3.5 text-muted", loading && "animate-spin text-gold-dark")} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* ─── 4 Metric Cards ──────────────────────────────────────────────── */}
      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Inventory Overview">
        {/* Metric 1: Total SKUs */}
        <div className="rounded-xl border border-line bg-surface p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted">Total Active SKUs</span>
            <div className="grid size-8 place-items-center rounded-lg bg-blue-50 text-blue-600">
              <Boxes className="size-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-black text-ink">{stats.totalSkus.toLocaleString()}</p>
          <p className="mt-1 text-[11px] text-muted">Garment size &amp; color variants</p>
        </div>

        {/* Metric 2: Total Units On Hand */}
        <div className="rounded-xl border border-line bg-surface p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted">Total Units On Hand</span>
            <div className="grid size-8 place-items-center rounded-lg bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="size-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-black text-ink">{stats.totalUnits.toLocaleString()}</p>
          <p className="mt-1 text-[11px] text-emerald-700 font-medium">Tirupur warehouse stock</p>
        </div>

        {/* Metric 3: Low Stock Alerts */}
        <div
          onClick={() => setStatusFilter("LOW_STOCK")}
          className={cn(
            "rounded-xl border p-4 shadow-xs cursor-pointer transition-colors",
            statusFilter === "LOW_STOCK" ? "border-amber-400 bg-amber-50/50" : "border-line bg-surface hover:bg-page",
          )}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted">Low Stock Alerts</span>
            <div className="grid size-8 place-items-center rounded-lg bg-amber-50 text-amber-600">
              <AlertTriangle className="size-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-black text-amber-700">{stats.lowStockCount}</p>
          <p className="mt-1 text-[11px] text-amber-800 font-medium">Variants with ≤ 10 units</p>
        </div>

        {/* Metric 4: Out of Stock */}
        <div
          onClick={() => setStatusFilter("OUT_OF_STOCK")}
          className={cn(
            "rounded-xl border p-4 shadow-xs cursor-pointer transition-colors",
            statusFilter === "OUT_OF_STOCK" ? "border-rose-400 bg-rose-50/50" : "border-line bg-surface hover:bg-page",
          )}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted">Out of Stock</span>
            <div className="grid size-8 place-items-center rounded-lg bg-rose-50 text-rose-600">
              <XCircle className="size-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-black text-rose-700">{stats.outOfStockCount}</p>
          <p className="mt-1 text-[11px] text-rose-800 font-medium">Zero units available</p>
        </div>
      </section>

      {/* ─── Search & Filters Bar ────────────────────────────────────────── */}
      <div className="rounded-xl border border-line bg-surface p-4 shadow-xs space-y-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-2.5 size-4 text-muted pointer-events-none" />
            <input
              type="text"
              placeholder="Search by Product Name or SKU (e.g. GM-TSHIRT-001)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="min-h-9 w-full rounded-lg border border-line bg-page pl-9 pr-3 text-xs text-ink placeholder:text-muted focus:border-gold focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-2.5 text-muted hover:text-ink"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          {/* Category Dropdown */}
          <div className="flex items-center gap-2">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="min-h-9 rounded-lg border border-line bg-page px-3 text-xs text-ink focus:border-gold focus:outline-none"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Status Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-line text-xs">
          <span className="text-muted font-semibold text-[11px] mr-1">Status:</span>
          {(
            [
              { key: "ALL", label: `All (${stats.totalSkus})` },
              { key: "HEALTHY", label: "Healthy Stock (> 10)" },
              { key: "LOW_STOCK", label: `Low Stock (${stats.lowStockCount})` },
              { key: "OUT_OF_STOCK", label: `Out of Stock (${stats.outOfStockCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={cn(
                "rounded-full px-3 py-1 font-bold text-xs transition-colors",
                statusFilter === tab.key
                  ? "bg-primary text-charcoal shadow-xs"
                  : "bg-page text-muted hover:text-ink border border-line",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* ─── Real-Time Inventory Table ────────────────────────────────────── */}
      <div className="rounded-xl border border-line bg-surface shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-line bg-page/70 text-[11px] font-bold uppercase tracking-wider text-muted">
                <th className="py-3 px-4">Garment / Product</th>
                <th className="py-3 px-4">SKU</th>
                <th className="py-3 px-4">Variant Attributes</th>
                <th className="py-3 px-4">Unit Price</th>
                <th className="py-3 px-4 text-center">Available Stock</th>
                <th className="py-3 px-4 text-center">Quick Adjust</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading && items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted">
                    <RefreshCw className="mx-auto size-6 animate-spin text-gold-dark mb-2" />
                    <span>Loading inventory from database...</span>
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted">
                    <Boxes className="mx-auto size-8 text-muted mb-2" />
                    <p className="font-bold text-ink">No garment variants found</p>
                    <p className="text-[11px]">Try clearing search or changing the filter.</p>
                  </td>
                </tr>
              ) : (
                items.map((item) => {
                  const isLow = item.onHand <= item.lowStockThreshold && item.onHand > 0;
                  const isOut = item.onHand === 0;
                  const isEditing = editingStock[item.variantId] !== undefined;
                  const draftVal = isEditing ? (editingStock[item.variantId] ?? item.onHand) : item.onHand;
                  const isSaving = savingId === item.variantId;

                  return (
                    <tr key={item.id} className="hover:bg-page/50 transition-colors">
                      {/* Product Name & Category */}
                      <td className="py-3 px-4 max-w-xs">
                        <div className="flex items-center gap-3">
                          <div className="relative size-10 shrink-0 rounded-md border border-line bg-page overflow-hidden">
                            {item.imagePublicId ? (
                              <Image
                                src={
                                  item.imagePublicId.startsWith("/") || item.imagePublicId.startsWith("http")
                                    ? item.imagePublicId
                                    : `/api/images/${item.imagePublicId}`
                                }
                                alt={item.productName}
                                fill
                                className="object-contain p-0.5"
                                sizes="40px"
                              />
                            ) : (
                              <div className="grid size-full place-items-center text-muted">
                                <Boxes className="size-4" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <Link
                              href={`/admin/products/${item.productId}`}
                              className="font-bold text-ink hover:text-gold-dark line-clamp-1 truncate"
                              title={item.productName}
                            >
                              {item.productName}
                            </Link>
                            <span className="block text-[10px] text-muted">{item.categoryName}</span>
                          </div>
                        </div>
                      </td>

                      {/* SKU */}
                      <td className="py-3 px-4 font-mono font-semibold text-ink whitespace-nowrap">
                        {item.sku}
                      </td>

                      {/* Variant Attributes (Color & Size) */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {item.colorName && (
                            <span className="inline-flex items-center gap-1 rounded bg-page border border-line px-1.5 py-0.5 text-[10px] font-semibold text-ink">
                              {item.colorHex && (
                                <span
                                  className="size-2 rounded-full border border-black/20"
                                  style={{ backgroundColor: item.colorHex }}
                                />
                              )}
                              <span>{item.colorName}</span>
                            </span>
                          )}
                          {item.size && (
                            <span className="rounded bg-page border border-line px-1.5 py-0.5 text-[10px] font-bold text-ink">
                              {item.size}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Price */}
                      <td className="py-3 px-4 font-bold text-ink whitespace-nowrap">
                        {formatPaise(item.pricePaise)}
                      </td>

                      {/* Available Stock Badge */}
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-black",
                            isOut
                              ? "bg-rose-50 text-rose-700 border border-rose-200"
                              : isLow
                              ? "bg-amber-50 text-amber-700 border border-amber-200"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-200",
                          )}
                        >
                          {isOut ? (
                            <XCircle className="size-3" />
                          ) : isLow ? (
                            <AlertTriangle className="size-3" />
                          ) : (
                            <CheckCircle2 className="size-3" />
                          )}
                          <span>{item.onHand} units</span>
                        </span>
                        {item.reserved > 0 && (
                          <span className="block text-[10px] text-muted mt-0.5">
                            ({item.reserved} in checkout)
                          </span>
                        )}
                      </td>

                      {/* Quick Adjust Buttons */}
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isSaving || item.onHand <= 0}
                            onClick={() => handleQuickDelta(item, -1)}
                            className="size-7 grid place-items-center rounded border border-line bg-page text-muted hover:text-ink hover:bg-surface disabled:opacity-40 transition-colors"
                            title="Decrement 1 unit"
                          >
                            <Minus className="size-3" />
                          </button>

                          <div className="relative">
                            <input
                              type="number"
                              min={0}
                              value={draftVal}
                              onChange={(e) => {
                                const val = parseInt(e.target.value, 10);
                                setEditingStock((prev) => ({
                                  ...prev,
                                  [item.variantId]: isNaN(val) ? 0 : val,
                                }));
                              }}
                              className={cn(
                                "h-7 w-16 text-center text-xs font-bold rounded border bg-page text-ink focus:outline-none focus:border-gold",
                                isEditing ? "border-gold bg-amber-50/50" : "border-line",
                              )}
                            />
                            {isEditing && (
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => handleInlineSave(item, draftVal)}
                                className="absolute -right-6 top-1 grid size-5 place-items-center rounded bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs"
                                title="Save new stock number"
                              >
                                {isSaving ? (
                                  <RefreshCw className="size-3 animate-spin" />
                                ) : (
                                  <Check className="size-3" />
                                )}
                              </button>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => handleQuickDelta(item, 5)}
                            className="rounded border border-line bg-page px-1.5 py-1 text-[10px] font-bold text-ink hover:bg-surface disabled:opacity-40 transition-colors"
                            title="Add 5 units"
                          >
                            +5
                          </button>
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => handleQuickDelta(item, 10)}
                            className="rounded border border-line bg-page px-1.5 py-1 text-[10px] font-bold text-ink hover:bg-surface disabled:opacity-40 transition-colors"
                            title="Add 10 units"
                          >
                            +10
                          </button>
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => handleQuickDelta(item, 50)}
                            className="rounded border border-line bg-page px-1.5 py-1 text-[10px] font-bold text-ink hover:bg-surface disabled:opacity-40 transition-colors"
                            title="Add 50 units (factory batch)"
                          >
                            +50
                          </button>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setNoteModalItem(item);
                            setModalQuantity(item.onHand);
                            setModalMode("SET");
                            setModalNote("");
                          }}
                          className="inline-flex items-center gap-1 rounded border border-line bg-page px-2 py-1 text-[11px] font-semibold text-ink hover:border-gold hover:text-gold-dark transition-colors"
                        >
                          <Edit3 className="size-3" />
                          <span>Audit Note</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* ─── Pagination Footer ─────────────────────────────────────────── */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-line bg-page/50 px-4 py-3 text-xs">
            <span className="text-muted">
              Showing {(page - 1) * 25 + 1}–{Math.min(page * 25, totalCount)} of {totalCount} variants
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => fetchInventory(page - 1)}
                className="rounded border border-line bg-surface px-3 py-1 font-semibold text-ink hover:bg-page disabled:opacity-40 transition-colors"
              >
                &larr; Previous
              </button>
              <span className="font-bold text-ink">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages || loading}
                onClick={() => fetchInventory(page + 1)}
                className="rounded border border-line bg-surface px-3 py-1 font-semibold text-ink hover:bg-page disabled:opacity-40 transition-colors"
              >
                Next &rarr;
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ─── Stock Adjustment with Audit Note Modal ───────────────────────── */}
      {noteModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div>
                <h3 className="text-base font-bold text-ink">Inventory Stock Adjustment</h3>
                <p className="text-xs text-muted">SKU: {noteModalItem.sku}</p>
              </div>
              <button
                type="button"
                onClick={() => setNoteModalItem(null)}
                className="rounded p-1 text-muted hover:text-ink"
              >
                <X className="size-5" />
              </button>
            </div>

            <form onSubmit={handleModalSubmit} className="space-y-4 text-xs">
              <div className="rounded-lg bg-page border border-line p-3">
                <p className="font-semibold text-ink">{noteModalItem.productName}</p>
                <p className="text-[11px] text-muted">
                  {[noteModalItem.colorName, noteModalItem.size].filter(Boolean).join(" · ")} • Current:{" "}
                  <span className="font-bold text-ink">{noteModalItem.onHand} units</span>
                </p>
              </div>

              <div>
                <label className="block font-semibold text-ink mb-1">Adjustment Type</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setModalMode("INCREMENT");
                      setModalQuantity(10);
                    }}
                    className={cn(
                      "rounded-lg border p-2 text-center font-bold transition-colors",
                      modalMode === "INCREMENT"
                        ? "border-gold bg-amber-50/70 text-charcoal"
                        : "border-line bg-page text-muted",
                    )}
                  >
                    Add / Subtract Delta (+/-)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setModalMode("SET");
                      setModalQuantity(noteModalItem.onHand);
                    }}
                    className={cn(
                      "rounded-lg border p-2 text-center font-bold transition-colors",
                      modalMode === "SET"
                        ? "border-gold bg-amber-50/70 text-charcoal"
                        : "border-line bg-page text-muted",
                    )}
                  >
                    Exact Physical Count (SET)
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-ink mb-1">
                  {modalMode === "SET" ? "New Total Count On Hand" : "Units to Add (use negative to reduce)"}
                </label>
                <input
                  type="number"
                  value={modalQuantity}
                  onChange={(e) => setModalQuantity(parseInt(e.target.value, 10) || 0)}
                  className="min-h-9 w-full rounded-lg border border-line bg-page px-3 text-xs font-bold text-ink focus:border-gold focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-ink mb-1">Audit Reason / Shipment Note</label>
                <input
                  type="text"
                  placeholder="e.g. Tirupur factory batch arrived, Damaged items removed..."
                  value={modalNote}
                  onChange={(e) => setModalNote(e.target.value)}
                  className="min-h-9 w-full rounded-lg border border-line bg-page px-3 text-xs text-ink focus:border-gold focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-line">
                <button
                  type="button"
                  onClick={() => setNoteModalItem(null)}
                  className="rounded-lg border border-line px-4 py-2 font-semibold text-ink hover:bg-page transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalSubmitting}
                  className="rounded-lg bg-primary px-4 py-2 font-bold text-charcoal hover:bg-primary-dark transition-colors disabled:opacity-50"
                >
                  {modalSubmitting ? "Saving..." : "Confirm Stock Change"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
