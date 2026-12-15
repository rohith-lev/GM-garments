"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  Plus,
  Upload,
  Download,
  Copy,
  Trash2,
  Edit,
  ArrowUpDown,
  Filter,
  CheckSquare,
  Square,
  AlertCircle,
} from "lucide-react";

import { formatPaise } from "@/lib/pricing/money";
import { StatusBadge } from "@/components/admin/status-badge";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { buildCsvDocument } from "@/lib/utils/csv";

type CategoryOption = { id: string; name: string; slug: string };
type BrandOption = { id: string; name: string; slug: string };

type ProductRow = {
  id: string;
  name: string;
  slug: string;
  sku: string;
  status: string;
  brandName: string | null;
  categoryName: string;
  minPricePaise: number;
  maxPricePaise?: number;
  maxMrpPaise: number;
  totalStock: number;
  inStock: boolean;
  variantCount: number;
  imageUrl: string | null;
  imageAlt: string;
  updatedAt: string;
};

export function ProductsClientTable({
  categories,
  brands,
}: {
  categories: CategoryOption[];
  brands: BrandOption[];
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [products, setProducts] = React.useState<ProductRow[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [loading, setLoading] = React.useState(true);

  // Filters
  const [search, setSearch] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState("");
  const [brandFilter, setBrandFilter] = React.useState("");
  const [stockFilter, setStockFilter] = React.useState("");
  const [sortBy, setSortBy] = React.useState("updatedAt-desc");

  // Selection
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());

  // Dialogs
  const [deleteTargetId, setDeleteTargetId] = React.useState<string | null>(null);
  const [bulkAction, setBulkAction] = React.useState<string | null>(null);
  const [targetCategory, setTargetCategory] = React.useState<string>("");
  const [priceChangePercent, setPriceChangePercent] = React.useState<number>(10);
  const [actionLoading, setActionLoading] = React.useState(false);

  // Search debounce
  React.useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(handler);
  }, [search]);

  // Load products from API
  const fetchProducts = React.useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("perPage", "20");
      if (debouncedSearch) params.set("q", debouncedSearch);
      if (statusFilter) params.set("status", statusFilter);
      if (categoryFilter) params.set("categoryId", categoryFilter);
      if (brandFilter) params.set("brandId", brandFilter);
      if (stockFilter) params.set("stockLevel", stockFilter);
      if (sortBy) params.set("sort", sortBy);

      const res = await fetch(`/api/admin/products?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Failed to load products");
      const data = await res.json();
      if (data.ok) {
        setProducts(data.data.items);
        setTotal(data.data.total);
        setTotalPages(data.data.totalPages);
      }
    } catch {
      toast({ title: "Failed to load products", variant: "error" });
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, statusFilter, categoryFilter, brandFilter, stockFilter, sortBy, toast]);

  React.useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Selection toggle
  const toggleSelectAll = () => {
    if (selectedIds.size === products.length && products.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(products.map((p) => p.id)));
    }
  };

  const toggleSelectRow = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  // Row actions
  async function handleDelete(id: string) {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete product");
      toast({ title: "Product soft-deleted successfully", variant: "success" });
      setDeleteTargetId(null);
      fetchProducts();
    } catch (err: any) {
      toast({ title: err.message || "Failed to delete product", variant: "error" });
    } finally {
      setActionLoading(false);
    }
  }

  async function handleDuplicate(id: string) {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/admin/products/${id}/duplicate`, { method: "POST" });
      if (!res.ok) throw new Error("Failed to duplicate product");
      toast({ title: "Product duplicated as draft", variant: "success" });
      fetchProducts();
    } catch (err: any) {
      toast({ title: err.message || "Failed to duplicate product", variant: "error" });
    } finally {
      setActionLoading(false);
    }
  }

  // Bulk actions
  async function executeBulkAction() {
    if (!bulkAction || selectedIds.size === 0) return;
    setActionLoading(true);

    try {
      const payload: any = {
        action: bulkAction,
        productIds: Array.from(selectedIds),
      };

      if (bulkAction === "change_category") {
        if (!targetCategory) throw new Error("Please select a target category");
        payload.categoryId = targetCategory;
      } else if (bulkAction === "update_price_percent") {
        payload.percentChange = priceChangePercent;
      }

      const res = await fetch("/api/admin/products/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error("Bulk action failed");
      toast({ title: `Bulk ${bulkAction} applied successfully`, variant: "success" });
      setSelectedIds(new Set());
      setBulkAction(null);
      fetchProducts();
    } catch (err: any) {
      toast({ title: err.message || "Failed to perform bulk action", variant: "error" });
    } finally {
      setActionLoading(false);
    }
  }

  // Export to CSV
  function exportCSV() {
    if (products.length === 0) return;
    const headers = ["ID", "Name", "SKU", "Category", "Brand", "PricePaise", "MRPPaise", "Stock", "Status"];
    const rows = products.map((p) => [
      p.id,
      p.name,
      p.sku,
      p.categoryName,
      p.brandName || "",
      p.minPricePaise,
      p.maxMrpPaise,
      p.totalStock,
      p.status,
    ]);

    const csvContent = buildCsvDocument(headers, rows);
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `gm_products_export_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      {/* Header and Action Buttons */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-ink">Products ({total})</h1>
          <p className="text-xs text-muted">Manage real inventory, variants, prices, and status.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportCSV}
            className="inline-flex min-h-9 items-center gap-1.5 rounded border border-line bg-surface px-3 text-xs font-semibold text-ink hover:bg-page transition-colors"
          >
            <Download className="size-3.5" />
            <span>Export CSV</span>
          </button>
          <a
            href="/api/admin/bulk/template"
            className="inline-flex min-h-9 items-center gap-1.5 rounded border border-line bg-surface px-3 text-xs font-semibold text-ink hover:bg-page transition-colors"
          >
            <Download className="size-3.5" />
            <span>Template</span>
          </a>
          <Link
            href="/admin/products/import"
            className="inline-flex min-h-9 items-center gap-1.5 rounded border border-line bg-surface px-3 text-xs font-semibold text-ink hover:bg-page transition-colors"
          >
            <Upload className="size-3.5" />
            <span>Import CSV</span>
          </Link>
          <Link
            href="/admin/products/new"
            className="inline-flex min-h-9 items-center gap-1.5 rounded bg-primary px-3 text-xs font-bold text-charcoal hover:bg-primary-dark transition-colors"
          >
            <Plus className="size-3.5" />
            <span>Add Product</span>
          </Link>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="rounded border border-line bg-surface p-3 shadow-xs space-y-3">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-5">
          {/* Search Box */}
          <div className="relative md:col-span-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted" />
            <input
              type="text"
              placeholder="Search name, SKU, or brand..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="min-h-9 w-full rounded border border-line bg-page pl-9 pr-3 text-xs text-ink placeholder:text-muted focus:border-gold focus:outline-none"
            />
          </div>

          {/* Category Filter */}
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="min-h-9 rounded border border-line bg-page px-2.5 text-xs text-ink focus:border-gold focus:outline-none"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="min-h-9 rounded border border-line bg-page px-2.5 text-xs text-ink focus:border-gold focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="PUBLISHED">Published</option>
            <option value="DRAFT">Draft</option>
            <option value="ARCHIVED">Archived</option>
          </select>

          {/* Stock Filter */}
          <select
            value={stockFilter}
            onChange={(e) => {
              setStockFilter(e.target.value);
              setPage(1);
            }}
            className="min-h-9 rounded border border-line bg-page px-2.5 text-xs text-ink focus:border-gold focus:outline-none"
          >
            <option value="">All Stock Levels</option>
            <option value="inStock">In Stock</option>
            <option value="lowStock">Low Stock (≤ 10)</option>
            <option value="outOfStock">Out of Stock</option>
          </select>
        </div>

        {/* Sorting row */}
        <div className="flex items-center justify-between border-t border-line/60 pt-2 text-xs text-muted">
          <div className="flex items-center gap-2">
            <span>Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded border border-line bg-page px-2 py-1 text-xs text-ink focus:border-gold focus:outline-none"
            >
              <option value="updatedAt-desc">Recently Updated</option>
              <option value="name-asc">Name (A-Z)</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="stock-desc">Stock: High to Low</option>
              <option value="stock-asc">Stock: Low to High</option>
            </select>
          </div>

          <div>
            Showing {(page - 1) * 20 + (products.length > 0 ? 1 : 0)}–{Math.min(page * 20, total)} of {total} items
          </div>
        </div>
      </div>

      {/* Bulk Action Sticky Bar */}
      {selectedIds.size > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-gold/40 bg-gold-soft p-3 text-xs text-charcoal shadow-sm">
          <div className="flex items-center gap-2">
            <span className="font-bold">{selectedIds.size}</span> product(s) selected
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setBulkAction("publish")}
              className="rounded bg-surface px-3 py-1 font-semibold text-ink border border-line hover:bg-page transition-colors"
            >
              Publish Selected
            </button>
            <button
              type="button"
              onClick={() => setBulkAction("unpublish")}
              className="rounded bg-surface px-3 py-1 font-semibold text-ink border border-line hover:bg-page transition-colors"
            >
              Unpublish Selected
            </button>
            <button
              type="button"
              onClick={() => setBulkAction("change_category")}
              className="rounded bg-surface px-3 py-1 font-semibold text-ink border border-line hover:bg-page transition-colors"
            >
              Change Category
            </button>
            <button
              type="button"
              onClick={() => setBulkAction("update_price_percent")}
              className="rounded bg-surface px-3 py-1 font-semibold text-ink border border-line hover:bg-page transition-colors"
            >
              Update Price %
            </button>
            <button
              type="button"
              onClick={() => setBulkAction("delete")}
              className="rounded bg-red-600 px-3 py-1 font-semibold text-white hover:bg-red-700 transition-colors"
            >
              Delete Selected
            </button>
          </div>
        </div>
      ) : null}

      {/* Main Table */}
      <div className="overflow-x-auto rounded border border-line bg-surface shadow-xs">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-line bg-surface-alt text-muted uppercase tracking-wider text-[11px]">
              <th className="p-3 w-10 text-center">
                <button type="button" onClick={toggleSelectAll} className="grid place-items-center">
                  {selectedIds.size > 0 && selectedIds.size === products.length ? (
                    <CheckSquare className="size-4 text-gold-dark" />
                  ) : (
                    <Square className="size-4 text-muted" />
                  )}
                </button>
              </th>
              <th className="p-3 w-14">Image</th>
              <th className="p-3">Product Name</th>
              <th className="p-3">SKU</th>
              <th className="p-3">Category</th>
              <th className="p-3">Selling Price</th>
              <th className="p-3">MRP</th>
              <th className="p-3 text-center">Stock</th>
              <th className="p-3 text-center">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {loading ? (
              <tr>
                <td colSpan={10} className="p-8 text-center text-muted">
                  Loading catalog inventory...
                </td>
              </tr>
            ) : products.length === 0 ? (
              <tr>
                <td colSpan={10} className="p-8 text-center text-muted">
                  No products found matching your search and filter criteria.
                </td>
              </tr>
            ) : (
              products.map((prod) => {
                const isSelected = selectedIds.has(prod.id);
                return (
                  <tr
                    key={prod.id}
                    className={`hover:bg-page/70 transition-colors ${isSelected ? "bg-gold-soft/30" : ""}`}
                  >
                    <td className="p-3 text-center">
                      <button type="button" onClick={() => toggleSelectRow(prod.id)}>
                        {isSelected ? (
                          <CheckSquare className="size-4 text-gold-dark" />
                        ) : (
                          <Square className="size-4 text-muted" />
                        )}
                      </button>
                    </td>
                    <td className="p-3">
                      <div className="relative size-10 overflow-hidden rounded border border-line bg-surface-alt">
                        {prod.imageUrl ? (
                          <Image
                            src={prod.imageUrl}
                            alt={prod.imageAlt}
                            fill
                            sizes="40px"
                            className="object-contain p-0.5"
                          />
                        ) : (
                          <div className="grid size-full place-items-center text-[10px] text-muted">GM</div>
                        )}
                      </div>
                    </td>
                    <td className="p-3 max-w-[240px]">
                      <Link
                        href={`/admin/products/${prod.id}`}
                        className="font-bold text-ink hover:text-gold-dark transition-colors line-clamp-1"
                      >
                        {prod.name}
                      </Link>
                      {prod.brandName ? (
                        <p className="text-[10px] text-muted uppercase tracking-wide">{prod.brandName}</p>
                      ) : null}
                    </td>
                    <td className="p-3 font-mono text-[11px] text-muted">{prod.sku}</td>
                    <td className="p-3 text-ink">{prod.categoryName}</td>
                    <td className="p-3 font-bold text-ink">
                      {prod.maxPricePaise && prod.maxPricePaise > prod.minPricePaise
                        ? `${formatPaise(prod.minPricePaise)} – ${formatPaise(prod.maxPricePaise)}`
                        : formatPaise(prod.minPricePaise)}
                    </td>
                    <td className="p-3 text-muted line-through">{formatPaise(prod.maxMrpPaise)}</td>
                    <td className="p-3 text-center">
                      <span
                        className={`font-bold ${
                          prod.totalStock <= 0
                            ? "text-red-600"
                            : prod.totalStock <= 10
                              ? "text-amber-600"
                              : "text-emerald-600"
                        }`}
                      >
                        {prod.totalStock}
                      </span>
                    </td>
                    <td className="p-3 text-center">
                      <StatusBadge status={prod.status} />
                    </td>
                    <td className="p-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          href={`/admin/products/${prod.id}`}
                          title="Edit Product"
                          className="p-1 rounded text-muted hover:text-ink hover:bg-page transition-colors"
                        >
                          <Edit className="size-3.5" />
                        </Link>
                        <button
                          type="button"
                          title="Duplicate Product"
                          onClick={() => handleDuplicate(prod.id)}
                          className="p-1 rounded text-muted hover:text-ink hover:bg-page transition-colors"
                        >
                          <Copy className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Delete Product"
                          onClick={() => setDeleteTargetId(prod.id)}
                          className="p-1 rounded text-muted hover:text-red-600 hover:bg-page transition-colors"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Bar */}
      {totalPages > 1 ? (
        <div className="flex items-center justify-between text-xs text-muted">
          <div>
            Page {page} of {totalPages}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="min-h-8 rounded border border-line bg-surface px-3 font-semibold text-ink hover:bg-page disabled:opacity-40 transition-colors"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="min-h-8 rounded border border-line bg-surface px-3 font-semibold text-ink hover:bg-page disabled:opacity-40 transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      ) : null}

      {/* Row Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteTargetId)}
        title="Soft Delete Product"
        message="This product will be archived and removed from storefront catalog listings. Existing order references will remain preserved."
        confirmLabel="Archive & Delete"
        isLoading={actionLoading}
        onConfirm={() => deleteTargetId && handleDelete(deleteTargetId)}
        onCancel={() => setDeleteTargetId(null)}
      />

      {/* Bulk Delete Dialog */}
      <ConfirmDialog
        isOpen={bulkAction === "delete"}
        title={`Soft Delete ${selectedIds.size} Products`}
        message="All selected products will be archived and hidden from public searches and storefront listings."
        confirmLabel="Confirm Bulk Delete"
        isLoading={actionLoading}
        onConfirm={executeBulkAction}
        onCancel={() => setBulkAction(null)}
      />

      {/* Bulk Publish / Unpublish Dialog */}
      <ConfirmDialog
        isOpen={bulkAction === "publish" || bulkAction === "unpublish"}
        title={`Bulk ${bulkAction === "publish" ? "Publish" : "Unpublish"}`}
        message={`Are you sure you want to ${bulkAction} all ${selectedIds.size} selected products?`}
        confirmLabel="Confirm"
        isDestructive={false}
        isLoading={actionLoading}
        onConfirm={executeBulkAction}
        onCancel={() => setBulkAction(null)}
      />

      {/* Bulk Category Change Modal */}
      {bulkAction === "change_category" ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded border border-line bg-surface p-6 shadow-xl">
            <h3 className="text-base font-bold text-ink">Change Category</h3>
            <p className="mt-1 text-xs text-muted">
              Move {selectedIds.size} selected products to a new category:
            </p>

            <select
              value={targetCategory}
              onChange={(e) => setTargetCategory(e.target.value)}
              className="mt-4 min-h-9 w-full rounded border border-line bg-page px-3 text-xs text-ink focus:border-gold focus:outline-none"
            >
              <option value="">Select Target Category...</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setBulkAction(null)}
                className="min-h-9 px-4 rounded border border-line bg-surface text-xs font-semibold text-ink hover:bg-page"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!targetCategory || actionLoading}
                onClick={executeBulkAction}
                className="min-h-9 px-4 rounded bg-primary text-xs font-bold text-charcoal hover:bg-primary-dark disabled:opacity-50"
              >
                {actionLoading ? "Moving..." : "Update Category"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Bulk Price % Change Modal */}
      {bulkAction === "update_price_percent" ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded border border-line bg-surface p-6 shadow-xl">
            <h3 className="text-base font-bold text-ink">Update Price By Percentage</h3>
            <p className="mt-1 text-xs text-muted">
              Adjust prices for {selectedIds.size} selected products (e.g. +10% for inflation or -15% for flash sale):
            </p>

            <div className="mt-4 flex items-center gap-2">
              <input
                type="number"
                value={priceChangePercent}
                onChange={(e) => setPriceChangePercent(parseFloat(e.target.value) || 0)}
                className="min-h-9 w-full rounded border border-line bg-page px-3 text-xs text-ink focus:border-gold focus:outline-none"
              />
              <span className="font-bold text-ink">%</span>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setBulkAction(null)}
                className="min-h-9 px-4 rounded border border-line bg-surface text-xs font-semibold text-ink hover:bg-page"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={executeBulkAction}
                className="min-h-9 px-4 rounded bg-primary text-xs font-bold text-charcoal hover:bg-primary-dark disabled:opacity-50"
              >
                {actionLoading ? "Updating..." : "Apply Price Change"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

