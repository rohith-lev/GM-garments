"use client";

import * as React from "react";
import { Printer, X } from "lucide-react";
import { formatPaise } from "@/lib/pricing/money";

export type ThermalInvoiceItem = {
  productName: string;
  variantLabel?: string | null;
  sku?: string | null;
  hsnCode?: string | null;
  taxRate?: number;
  taxPaise?: number;
  quantity: number;
  unitPricePaise: number;
  totalPaise: number;
};

export type ThermalInvoiceOrder = {
  number: string;
  createdAt: string | Date;
  status?: string;
  paymentLabel?: string;
  customerName: string;
  customerPhone: string;
  shippingAddressText: string;
  subtotalPaise: number;
  taxPaise: number;
  shippingPaise: number;
  couponDiscountPaise?: number;
  totalPaise: number;
  items: ThermalInvoiceItem[];
};

type PaperWidth = "55mm" | "80mm";

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildThermalHtml(order: ThermalInvoiceOrder, width: PaperWidth): string {
  const is55 = width === "55mm";
  const pageWidth = is55 ? "55mm" : "80mm";
  const contentWidth = is55 ? "46mm" : "70mm";
  const baseFont = is55 ? "9px" : "10.5px";
  const titleFont = is55 ? "12.5px" : "15px";
  const dateStr = new Date(order.createdAt).toLocaleString("en-IN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const itemRows = order.items
    .map((it) => {
      const variantPart = it.variantLabel ? ` (${escapeHtml(it.variantLabel)})` : "";
      const hsnPart = it.hsnCode ? `HSN:${escapeHtml(it.hsnCode)}` : "";
      const gstPart = typeof it.taxRate === "number" ? `GST:${it.taxRate}%` : "";
      const metaLine = [hsnPart, gstPart].filter(Boolean).join(" | ");
      if (is55) {
        return `
          <div class="item">
            <div class="item-name">${escapeHtml(it.productName)}${variantPart}</div>
            ${metaLine ? `<div class="muted">${metaLine}</div>` : ""}
            <div class="row">
              <span>${it.quantity} x ${escapeHtml(formatPaise(it.unitPricePaise))}</span>
              <span class="bold">${escapeHtml(formatPaise(it.totalPaise))}</span>
            </div>
          </div>
        `;
      }
      return `
        <tr>
          <td>
            <div class="bold">${escapeHtml(it.productName)}${variantPart}</div>
            ${metaLine ? `<div class="muted">${metaLine}</div>` : ""}
          </td>
          <td class="right">${it.quantity}</td>
          <td class="right">${escapeHtml(formatPaise(it.unitPricePaise))}</td>
          <td class="right bold">${escapeHtml(formatPaise(it.totalPaise))}</td>
        </tr>
      `;
    })
    .join("");

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Invoice ${escapeHtml(order.number)}</title>
  <style>
    @page {
      size: ${pageWidth} auto;
      margin: 0mm;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #fff;
      color: #000;
    }
    body {
      margin: 0 auto;
      padding: 1.5mm;
      width: ${contentWidth};
      max-width: ${contentWidth};
      font-family: "Courier New", Courier, monospace;
      font-size: ${baseFont};
      font-weight: 600;
      line-height: 1.35;
      color: #000;
      background: #fff;
      overflow-wrap: anywhere;
    }
    .center { text-align: center; }
    .right { text-align: right; }
    .bold { font-weight: 800; }
    .title { font-size: ${titleFont}; font-weight: 900; letter-spacing: 0.4px; }
    .muted { font-size: ${is55 ? "8.5px" : "9.5px"}; font-weight: 600; color: #000; }
    .hr { border-top: 1px dashed #000; margin: 4px 0; }
    .row { display: flex; justify-content: space-between; align-items: flex-start; gap: 4px; }
    .row > span:first-child { flex-shrink: 0; }
    .row > span:last-child { text-align: right; word-break: break-word; }
    .item { margin-bottom: 4px; }
    .item-name { font-weight: 800; word-break: break-word; }
    table { width: 100%; border-collapse: collapse; table-layout: fixed; }
    th { border-bottom: 1px dashed #000; padding: 3px 0; text-align: left; font-size: ${is55 ? "8.5px" : "10px"}; font-weight: 800; }
    th.right, td.right { text-align: right; }
    td { padding: 3px 0; vertical-align: top; word-break: break-word; }
    .grand { font-size: ${is55 ? "11px" : "12.5px"}; font-weight: 900; margin-top: 3px; }
  </style>
</head>
<body>
  <div class="center">
    <div class="title">GM GARMENTS</div>
    <div class="muted">Wholesale &amp; Retail • Tirupur, TN</div>
    <div class="bold" style="margin-top:2px;">TAX INVOICE (${width})</div>
  </div>
  <div class="hr"></div>
  <div class="row"><span>Bill No:</span><span class="bold">${escapeHtml(order.number)}</span></div>
  <div class="row"><span>Date:</span><span>${escapeHtml(dateStr)}</span></div>
  <div class="row"><span>Pay:</span><span>${escapeHtml(order.paymentLabel || order.status || "PAID")}</span></div>
  <div class="hr"></div>
  <div><span class="bold">To:</span> ${escapeHtml(order.customerName)}</div>
  <div><span class="bold">Ph:</span> ${escapeHtml(order.customerPhone)}</div>
  <div class="muted">${escapeHtml(order.shippingAddressText)}</div>
  <div class="hr"></div>
  ${
    is55
      ? itemRows
      : `<table>
          <thead>
            <tr>
              <th>Item</th>
              <th class="right">Qty</th>
              <th class="right">Rate</th>
              <th class="right">Amt</th>
            </tr>
          </thead>
          <tbody>${itemRows}</tbody>
        </table>`
  }
  <div class="hr"></div>
  <div class="row"><span>Subtotal (Excl. GST)</span><span>${escapeHtml(formatPaise(order.subtotalPaise))}</span></div>
  ${
    order.couponDiscountPaise && order.couponDiscountPaise > 0
      ? `<div class="row"><span>Coupon Discount</span><span>-${escapeHtml(formatPaise(order.couponDiscountPaise))}</span></div>`
      : ""
  }
  <div class="row"><span>GST (Tax)</span><span>+${escapeHtml(formatPaise(order.taxPaise))}</span></div>
  <div class="row"><span>Delivery</span><span>${order.shippingPaise === 0 ? "FREE" : escapeHtml(formatPaise(order.shippingPaise))}</span></div>
  <div class="hr"></div>
  <div class="row grand"><span>GRAND TOTAL</span><span>${escapeHtml(formatPaise(order.totalPaise))}</span></div>
  <div class="hr"></div>
  <div class="center muted" style="margin-top:4px;">
    Thank you for shopping with GM Garments!<br/>
    Tirupur Surplus &amp; Export Apparel
  </div>
</body>
</html>`;
}

export function ThermalInvoiceButton({
  order,
  label = "Print Thermal Bill (55mm / 80mm)",
  className,
}: {
  order: ThermalInvoiceOrder;
  label?: string;
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [paperWidth, setPaperWidth] = React.useState<PaperWidth>(() => {
    if (typeof window === "undefined") return "55mm";
    try {
      const saved = window.localStorage.getItem("gm_thermal_paper_width");
      return saved === "55mm" || saved === "80mm" ? saved : "55mm";
    } catch {
      return "55mm";
    }
  });

  const changePaperWidth = (w: PaperWidth) => {
    setPaperWidth(w);
    try {
      localStorage.setItem("gm_thermal_paper_width", w);
    } catch {}
  };

  const handlePrint = (selectedWidth: PaperWidth) => {
    const html = buildThermalHtml(order, selectedWidth);
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(html);
      doc.close();
      iframe.contentWindow?.focus();
      setTimeout(() => {
        iframe.contentWindow?.print();
        setTimeout(() => {
          document.body.removeChild(iframe);
        }, 1000);
      }, 150);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          className ||
          "inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-gold/60 bg-amber-50 px-4 text-xs font-bold text-charcoal hover:bg-amber-100 transition-colors cursor-pointer"
        }
      >
        <Printer className="size-3.5 text-gold-dark" />
        <span>{label}</span>
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-line bg-surface p-5 shadow-2xl space-y-4 text-left">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div>
                <h3 className="text-sm font-black text-ink">Thermal Printer Invoice</h3>
                <p className="text-[11px] text-muted">Select roll width (55mm or 80mm) &amp; print</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded p-1 text-muted hover:text-ink"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Paper Size Switcher */}
            <div className="grid grid-cols-2 gap-2 rounded-lg border border-line bg-page p-1">
              {(["55mm", "80mm"] as const).map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => changePaperWidth(size)}
                  className={`rounded-md py-1.5 text-xs font-bold transition-colors ${
                    paperWidth === size
                      ? "bg-charcoal text-white shadow-xs"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  {size} Thermal Roll
                </button>
              ))}
            </div>

            {/* Live Receipt Preview */}
            <div className="flex justify-center rounded-lg border border-line bg-page p-3 max-h-[52vh] overflow-y-auto">
              <div
                style={{ width: paperWidth === "55mm" ? "210px" : "305px" }}
                className="bg-white text-black p-3 shadow-sm border border-dashed border-gray-300 font-mono text-[11px] leading-snug"
              >
                <div className="text-center">
                  <p className="font-extrabold text-sm tracking-wide">GM GARMENTS</p>
                  <p className="text-[10px] text-gray-600">Wholesale &amp; Retail • Tirupur, TN</p>
                  <p className="font-bold text-[10px] mt-0.5">TAX INVOICE ({paperWidth})</p>
                </div>
                <div className="my-2 border-t border-dashed border-black" />
                <div className="flex justify-between text-[10px]">
                  <span>Bill No:</span>
                  <span className="font-bold">{order.number}</span>
                </div>
                <div className="flex justify-between text-[10px]">
                  <span>Date:</span>
                  <span>
                    {new Date(order.createdAt).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                    })}
                  </span>
                </div>
                <div className="my-2 border-t border-dashed border-black" />
                <p className="text-[10px]">
                  <strong>To:</strong> {order.customerName} ({order.customerPhone})
                </p>
                <p className="text-[9px] text-gray-600">{order.shippingAddressText}</p>
                <div className="my-2 border-t border-dashed border-black" />

                <div className="space-y-1.5">
                  {order.items.map((it, idx) => (
                    <div key={idx} className="text-[10px]">
                      <p className="font-bold">
                        {it.productName}
                        {it.variantLabel ? ` (${it.variantLabel})` : ""}
                      </p>
                      <div className="flex justify-between text-gray-700">
                        <span>
                          {it.quantity} x {formatPaise(it.unitPricePaise)}
                          {typeof it.taxRate === "number" ? ` (${it.taxRate}% GST)` : ""}
                        </span>
                        <span className="font-bold text-black">{formatPaise(it.totalPaise)}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="my-2 border-t border-dashed border-black" />
                <div className="space-y-0.5 text-[10px]">
                  <div className="flex justify-between">
                    <span>Subtotal (Excl. GST)</span>
                    <span>{formatPaise(order.subtotalPaise)}</span>
                  </div>
                  {order.couponDiscountPaise && order.couponDiscountPaise > 0 ? (
                    <div className="flex justify-between">
                      <span>Coupon Discount</span>
                      <span>-{formatPaise(order.couponDiscountPaise)}</span>
                    </div>
                  ) : null}
                  <div className="flex justify-between">
                    <span>GST (Tax)</span>
                    <span>+{formatPaise(order.taxPaise)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Delivery</span>
                    <span>{order.shippingPaise === 0 ? "FREE" : formatPaise(order.shippingPaise)}</span>
                  </div>
                </div>
                <div className="my-2 border-t border-dashed border-black" />
                <div className="flex justify-between font-extrabold text-xs">
                  <span>GRAND TOTAL</span>
                  <span>{formatPaise(order.totalPaise)}</span>
                </div>
                <div className="my-2 border-t border-dashed border-black" />
                <p className="text-center text-[9px] text-gray-600">
                  Thank you for shopping with GM Garments!
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => handlePrint("55mm")}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-page px-3 text-xs font-bold text-ink hover:bg-cream cursor-pointer"
              >
                <Printer className="size-3.5" />
                <span>Print 55mm</span>
              </button>
              <button
                type="button"
                onClick={() => handlePrint("80mm")}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-bold text-charcoal hover:bg-primary-dark cursor-pointer"
              >
                <Printer className="size-3.5" />
                <span>Print 80mm</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

