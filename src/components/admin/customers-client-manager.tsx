"use client";

import * as React from "react";
import Link from "next/link";
import {
  Search,
  Users,
  UserCheck,
  ShoppingBag,
  IndianRupee,
  Download,
  Eye,
  MapPin,
  Phone,
  Mail,
  CheckCircle2,
} from "lucide-react";

import { formatPaise } from "@/lib/pricing/money";
import { useToast } from "@/components/ui/toast";

type CustomerRow = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  isActive: boolean;
  isVerified: boolean;
  createdAt: string;
  addressCount: number;
  primaryLocation: string | null;
  orderCount: number;
  totalSpentPaise: number;
  lastOrderNumber: string | null;
  lastOrderAt: string | null;
};

type CustomerSummary = {
  totalCustomers: number;
  activeCustomers: number;
  customersWithOrders: number;
  totalRevenuePaise: number;
};

export function CustomersClientManager() {
  const { toast } = useToast();

  const [customers, setCustomers] = React.useState<CustomerRow[]>([]);
  const [summary, setSummary] = React.useState<CustomerSummary>({
    totalCustomers: 0,
    activeCustomers: 0,
    customersWithOrders: 0,
    totalRevenuePaise: 0,
  });
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [loading, setLoading] = React.useState(true);

  const [search, setSearch] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [sortBy, setSortBy] = React.useState("newest");

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchCustomers = React.useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("perPage", "25");
      if (debouncedSearch) params.set("q", debouncedSearch);
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (sortBy) params.set("sort", sortBy);

      const res = await fetch(`/api/admin/customers?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Failed to load customers");
      const json = await res.json();
      if (json.ok) {
        setCustomers(json.data.items);
        setTotal(json.data.total);
        setTotalPages(json.data.totalPages);
        setSummary(json.data.summary);
      }
    } catch {
      toast({ title: "Failed to load customers", variant: "error" });
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, statusFilter, sortBy, toast]);

  React.useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  function exportCSV() {
    if (customers.length === 0) return;
    const headers = [
      "Customer ID",
      "Name",
      "Phone",
      "Email",
      "Location",
      "Orders",
      "Total Spent (INR)",
      "Status",
      "Joined At",
    ];
    const rows = customers.map((c) => [
      c.id,
      `"${c.name.replace(/"/g, '""')}"`,
      c.phone || "",
      c.email || "",
      `"${(c.primaryLocation || "").replace(/"/g, '""')}"`,
      c.orderCount,
      (c.totalSpentPaise / 100).toFixed(2),
      c.isActive ? "Active" : "Inactive",
      new Date(c.createdAt).toLocaleDateString("en-IN"),
    ]);

    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `gm_customers_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-ink">Customers ({total})</h1>
          <p className="text-xs text-muted">
            View all registered shoppers, saved addresses, order history, and lifetime spend.
          </p>
        </div>

        <button
          type="button"
          onClick={exportCSV}
          disabled={customers.length === 0}
          className="inline-flex min-h-9 items-center gap-1.5 rounded border border-line bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-page transition-colors disabled:opacity-40"
        >
          <Download className="size-3.5" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded border border-line bg-surface p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Total Customers</span>
            <Users className="size-4 text-gold" />
          </div>
          <p className="mt-1.5 text-2xl font-black text-ink">{summary.totalCustomers}</p>
        </div>
        <div className="rounded border border-line bg-surface p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Active Accounts</span>
            <UserCheck className="size-4 text-green-600" />
          </div>
          <p className="mt-1.5 text-2xl font-black text-ink">{summary.activeCustomers}</p>
        </div>
        <div className="rounded border border-line bg-surface p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Repeat / Ordered</span>
            <ShoppingBag className="size-4 text-blue-600" />
          </div>
          <p className="mt-1.5 text-2xl font-black text-ink">{summary.customersWithOrders}</p>
        </div>
        <div className="rounded border border-line bg-surface p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Customer Revenue</span>
            <IndianRupee className="size-4 text-gold-dark" />
          </div>
          <p className="mt-1.5 text-2xl font-black text-ink">{formatPaise(summary.totalRevenuePaise)}</p>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col gap-3 rounded border border-line bg-surface p-3 shadow-xs sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            type="text"
            placeholder="Search by customer name, phone, email, city, or PIN..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="min-h-9 w-full rounded border border-line bg-page pl-9 pr-3 text-xs text-ink placeholder:text-muted focus:border-gold focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="min-h-9 rounded border border-line bg-page px-3 text-xs font-semibold text-ink focus:border-gold focus:outline-none"
          >
            <option value="all">All Status</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setPage(1);
            }}
            className="min-h-9 rounded border border-line bg-page px-3 text-xs font-semibold text-ink focus:border-gold focus:outline-none"
          >
            <option value="newest">Newest Joined</option>
            <option value="spent-desc">Highest Spend</option>
            <option value="orders-desc">Most Orders</option>
            <option value="name-asc">Name (A–Z)</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded border border-line bg-surface shadow-xs">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-line bg-surface-alt text-[11px] uppercase tracking-wider text-muted">
              <th className="p-3">Customer</th>
              <th className="p-3">Contact</th>
              <th className="p-3">Primary Location</th>
              <th className="p-3 text-center">Orders</th>
              <th className="p-3 text-right">Total Spent</th>
              <th className="p-3">Joined</th>
              <th className="p-3 text-center">Status</th>
              <th className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {loading ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-muted">
                  Loading customer directory...
                </td>
              </tr>
            ) : customers.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-muted">
                  No customers found matching your filters.
                </td>
              </tr>
            ) : (
              customers.map((c) => (
                <tr key={c.id} className="hover:bg-page/60 transition-colors">
                  <td className="p-3">
                    <Link
                      href={`/admin/customers/${c.id}`}
                      className="font-bold text-ink hover:text-gold-dark transition-colors flex items-center gap-1.5"
                    >
                      <span>{c.name}</span>
                      {c.isVerified && (
                        <CheckCircle2 className="size-3.5 text-green-600 shrink-0" aria-label="Verified" />
                      )}
                    </Link>
                    <p className="font-mono text-[10px] text-muted">{c.id}</p>
                  </td>
                  <td className="p-3 space-y-0.5">
                    {c.phone && (
                      <div className="flex items-center gap-1 text-ink font-medium">
                        <Phone className="size-3 text-muted" />
                        <span>{c.phone}</span>
                      </div>
                    )}
                    {c.email && (
                      <div className="flex items-center gap-1 text-muted">
                        <Mail className="size-3" />
                        <span className="truncate max-w-[180px]">{c.email}</span>
                      </div>
                    )}
                  </td>
                  <td className="p-3">
                    {c.primaryLocation ? (
                      <div className="flex items-center gap-1 text-ink">
                        <MapPin className="size-3 text-gold shrink-0" />
                        <span className="truncate max-w-[200px]">{c.primaryLocation}</span>
                        {c.addressCount > 1 && (
                          <span className="rounded bg-page px-1.5 py-0.5 text-[10px] text-muted border border-line">
                            +{c.addressCount - 1}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className="p-3 text-center">
                    <span className="inline-flex min-w-7 items-center justify-center rounded-full bg-page px-2 py-0.5 font-bold text-ink border border-line">
                      {c.orderCount}
                    </span>
                  </td>
                  <td className="p-3 text-right font-bold text-ink">
                    {formatPaise(c.totalSpentPaise)}
                  </td>
                  <td className="p-3 text-muted whitespace-nowrap">
                    {new Date(c.createdAt).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </td>
                  <td className="p-3 text-center">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                        c.isActive
                          ? "bg-green-100 text-green-800"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {c.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="p-3 text-right">
                    <Link
                      href={`/admin/customers/${c.id}`}
                      className="inline-flex items-center gap-1 rounded border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-ink hover:bg-page transition-colors"
                    >
                      <Eye className="size-3.5" />
                      <span>View</span>
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-muted">
          <span>
            Page <strong className="text-ink">{page}</strong> of{" "}
            <strong className="text-ink">{totalPages}</strong>
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded border border-line bg-surface px-3 py-1 font-semibold text-ink hover:bg-page disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded border border-line bg-surface px-3 py-1 font-semibold text-ink hover:bg-page disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

