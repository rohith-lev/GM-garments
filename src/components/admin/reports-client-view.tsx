"use client";

import * as React from "react";
import { Download, BarChart3, Store, Globe, ReceiptText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatPaise } from "@/lib/pricing/money";
import { buildCsvDocument } from "@/lib/utils/csv";

type ReportData = {
  range: string;
  summary: {
    totalOrders: number;
    totalRevenuePaise: number;
    totalTaxPaise: number;
    web: { orders: number; revenuePaise: number; taxPaise: number };
    pos: { orders: number; revenuePaise: number; taxPaise: number };
  };
  sections: Array<{ name: string; code: string; orders: number; revenuePaise: number }>;
  employees: Array<{ name: string; bills: number; revenuePaise: number; avgBillPaise: number }>;
  payments: Array<{ method: string; count: number; amountPaise: number }>;
  hsnSummary: Array<{
    hsnCode: string;
    gstRate: number;
    quantity: number;
    taxablePaise: number;
    cgstPaise: number;
    sgstPaise: number;
    igstPaise: number;
    totalTaxPaise: number;
  }>;
};

export function ReportsClientView({ initialData }: { initialData: ReportData }) {
  const [data, setData] = React.useState<ReportData>(initialData);
  const [range, setRange] = React.useState(initialData.range || "30d");
  const [loading, setLoading] = React.useState(false);

  async function loadRange(nextRange: string) {
    setRange(nextRange);
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/reports?range=${encodeURIComponent(nextRange)}`);
      const json = await res.json();
      if (res.ok && json.ok) {
        setData(json.data);
      }
    } finally {
      setLoading(false);
    }
  }

  function exportGstCsv() {
    if (data.hsnSummary.length === 0) return;
    const headers = [
      "HSN Code",
      "GST Rate (%)",
      "Qty",
      "Taxable Value (INR)",
      "CGST (INR)",
      "SGST (INR)",
      "IGST (INR)",
      "Total Tax (INR)",
    ];
    const rows = data.hsnSummary.map((h) => [
      h.hsnCode,
      h.gstRate,
      h.quantity,
      (h.taxablePaise / 100).toFixed(2),
      (h.cgstPaise / 100).toFixed(2),
      (h.sgstPaise / 100).toFixed(2),
      (h.igstPaise / 100).toFixed(2),
      (h.totalTaxPaise / 100).toFixed(2),
    ]);
    const csv = buildCsvDocument(headers, rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `gm_gst_hsn_report_${range}_${Date.now()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-ink">Sales &amp; GST Reports</h1>
          <p className="mt-1 text-sm text-muted">
            Unified Web + Retail POS analytics, section breakdown, employee billing, and HSN GST summary.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "7d", label: "7 Days" },
              { id: "30d", label: "30 Days" },
              { id: "month", label: "This Month" },
              { id: "all", label: "All Time" },
            ] as const
          ).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => loadRange(r.id)}
              disabled={loading}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                range === r.id
                  ? "bg-charcoal text-white border-charcoal"
                  : "bg-card text-ink border-line hover:bg-page"
              }`}
            >
              {r.label}
            </button>
          ))}
          <Button type="button" size="sm" variant="outline" onClick={exportGstCsv} disabled={data.hsnSummary.length === 0}>
            <Download className="size-3.5" />
            Export GST CSV
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-line bg-card p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Combined Revenue</span>
            <BarChart3 className="size-4 text-gold-dark" />
          </div>
          <p className="mt-2 text-2xl font-black text-ink">{formatPaise(data.summary.totalRevenuePaise)}</p>
          <p className="text-[11px] text-muted mt-0.5">{data.summary.totalOrders} paid orders</p>
        </div>

        <div className="rounded-xl border border-line bg-card p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>E-Commerce Web</span>
            <Globe className="size-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-black text-ink">{formatPaise(data.summary.web.revenuePaise)}</p>
          <p className="text-[11px] text-muted mt-0.5">{data.summary.web.orders} web orders</p>
        </div>

        <div className="rounded-xl border border-line bg-card p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Retail POS Billing</span>
            <Store className="size-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-black text-ink">{formatPaise(data.summary.pos.revenuePaise)}</p>
          <p className="text-[11px] text-muted mt-0.5">{data.summary.pos.orders} store bills</p>
        </div>

        <div className="rounded-xl border border-line bg-card p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Total GST Collected</span>
            <ReceiptText className="size-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-black text-ink">{formatPaise(data.summary.totalTaxPaise)}</p>
          <p className="text-[11px] text-muted mt-0.5">CGST + SGST + IGST</p>
        </div>
      </div>

      {/* Section, Employee, Payment Mode */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-line bg-card p-4 shadow-2xs">
          <h2 className="text-sm font-bold text-ink border-b border-line pb-2">Section Performance</h2>
          <div className="mt-3 space-y-2 text-xs">
            {data.sections.length === 0 ? (
              <p className="text-muted">No section-tagged sales in this period.</p>
            ) : (
              data.sections.map((s) => (
                <div key={s.code} className="flex items-center justify-between">
                  <span>
                    <strong className="text-ink">{s.name}</strong>{" "}
                    <span className="text-muted">({s.orders})</span>
                  </span>
                  <span className="font-semibold text-ink">{formatPaise(s.revenuePaise)}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-line bg-card p-4 shadow-2xs">
          <h2 className="text-sm font-bold text-ink border-b border-line pb-2">Employee POS Billing</h2>
          <div className="mt-3 space-y-2 text-xs">
            {data.employees.length === 0 ? (
              <p className="text-muted">No employee POS bills in this period.</p>
            ) : (
              data.employees.map((e, i) => (
                <div key={`${e.name}-${i}`} className="flex items-center justify-between">
                  <span>
                    <strong className="text-ink">{e.name}</strong>{" "}
                    <span className="text-muted">({e.bills} bills)</span>
                  </span>
                  <span className="font-semibold text-ink">{formatPaise(e.revenuePaise)}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-line bg-card p-4 shadow-2xs">
          <h2 className="text-sm font-bold text-ink border-b border-line pb-2">Payment Modes</h2>
          <div className="mt-3 space-y-2 text-xs">
            {data.payments.length === 0 ? (
              <p className="text-muted">No captured payments in this period.</p>
            ) : (
              data.payments.map((p) => (
                <div key={p.method} className="flex items-center justify-between">
                  <span>
                    <strong className="text-ink">{p.method}</strong>{" "}
                    <span className="text-muted">({p.count})</span>
                  </span>
                  <span className="font-semibold text-ink">{formatPaise(p.amountPaise)}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* HSN / GST Summary Table */}
      <div className="rounded-xl border border-line bg-card shadow-2xs overflow-hidden">
        <div className="border-b border-line px-4 py-3">
          <h2 className="text-sm font-bold text-ink">HSN-Wise GST Summary</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-page border-b border-line text-[11px] text-muted uppercase">
              <tr>
                <th className="py-2.5 px-4">HSN Code</th>
                <th className="py-2.5 px-3 text-right">GST %</th>
                <th className="py-2.5 px-3 text-right">Qty</th>
                <th className="py-2.5 px-3 text-right">Taxable Value</th>
                <th className="py-2.5 px-3 text-right">CGST</th>
                <th className="py-2.5 px-3 text-right">SGST</th>
                <th className="py-2.5 px-3 text-right">IGST</th>
                <th className="py-2.5 px-4 text-right">Total Tax</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.hsnSummary.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-muted">
                    No taxable sales recorded in this period.
                  </td>
                </tr>
              ) : (
                data.hsnSummary.map((h) => (
                  <tr key={`${h.hsnCode}-${h.gstRate}`}>
                    <td className="py-2.5 px-4 font-mono font-semibold text-ink">{h.hsnCode}</td>
                    <td className="py-2.5 px-3 text-right">{h.gstRate}%</td>
                    <td className="py-2.5 px-3 text-right">{h.quantity}</td>
                    <td className="py-2.5 px-3 text-right font-medium">{formatPaise(h.taxablePaise)}</td>
                    <td className="py-2.5 px-3 text-right">{formatPaise(h.cgstPaise)}</td>
                    <td className="py-2.5 px-3 text-right">{formatPaise(h.sgstPaise)}</td>
                    <td className="py-2.5 px-3 text-right">{formatPaise(h.igstPaise)}</td>
                    <td className="py-2.5 px-4 text-right font-bold text-ink">{formatPaise(h.totalTaxPaise)}</td>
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
