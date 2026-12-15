import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { apiSuccess, handleApiError } from "@/lib/utils/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function resolveRangeStart(range: string): Date | null {
  const now = new Date();
  if (range === "7d") {
    return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  }
  if (range === "30d") {
    return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  }
  if (range === "month") {
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }
  return null;
}

export async function GET(request: NextRequest) {
  try {
    await requireAdminActor(request, "payments.view");
    const range = request.nextUrl.searchParams.get("range") || "30d";
    const start = resolveRangeStart(range);

    const orders = await prisma.order.findMany({
      where: {
        status: { notIn: ["PENDING_PAYMENT", "PAYMENT_FAILED", "EXPIRED", "CANCELLED"] },
        ...(start ? { createdAt: { gte: start } } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 2000,
      select: {
        id: true,
        channel: true,
        totalPaise: true,
        taxPaise: true,
        cgstPaise: true,
        sgstPaise: true,
        igstPaise: true,
        section: { select: { id: true, name: true, code: true } },
        billedBy: { select: { id: true, name: true } },
        payments: {
          where: { status: "CAPTURED" },
          select: { provider: true, amountPaise: true },
        },
        items: {
          select: {
            hsnCode: true,
            taxRate: true,
            quantity: true,
            totalPaise: true,
            taxPaise: true,
          },
        },
      },
    });

    const channels = {
      WEB: { orders: 0, revenuePaise: 0, taxPaise: 0 },
      POS: { orders: 0, revenuePaise: 0, taxPaise: 0 },
    };

    const sectionMap = new Map<string, { name: string; code: string; orders: number; revenuePaise: number }>();
    const employeeMap = new Map<string, { name: string; bills: number; revenuePaise: number }>();
    const paymentMap = new Map<string, { method: string; count: number; amountPaise: number }>();
    const hsnMap = new Map<
      string,
      {
        hsnCode: string;
        gstRate: number;
        quantity: number;
        taxablePaise: number;
        cgstPaise: number;
        sgstPaise: number;
        igstPaise: number;
        totalTaxPaise: number;
      }
    >();

    for (const o of orders) {
      const ch = o.channel === "POS" ? "POS" : "WEB";
      channels[ch].orders += 1;
      channels[ch].revenuePaise += o.totalPaise;
      channels[ch].taxPaise += o.taxPaise;

      if (o.section) {
        const prev = sectionMap.get(o.section.id) ?? {
          name: o.section.name,
          code: o.section.code,
          orders: 0,
          revenuePaise: 0,
        };
        prev.orders += 1;
        prev.revenuePaise += o.totalPaise;
        sectionMap.set(o.section.id, prev);
      }

      if (o.billedBy) {
        const prev = employeeMap.get(o.billedBy.id) ?? {
          name: o.billedBy.name || "Staff",
          bills: 0,
          revenuePaise: 0,
        };
        prev.bills += 1;
        prev.revenuePaise += o.totalPaise;
        employeeMap.set(o.billedBy.id, prev);
      }

      for (const p of o.payments) {
        const key = String(p.provider);
        const prev = paymentMap.get(key) ?? { method: key, count: 0, amountPaise: 0 };
        prev.count += 1;
        prev.amountPaise += p.amountPaise;
        paymentMap.set(key, prev);
      }

      const isIntraState = o.igstPaise === 0;
      for (const item of o.items) {
        const hsn = item.hsnCode || "61091000";
        const key = `${hsn}:${item.taxRate}`;
        const prev = hsnMap.get(key) ?? {
          hsnCode: hsn,
          gstRate: item.taxRate,
          quantity: 0,
          taxablePaise: 0,
          cgstPaise: 0,
          sgstPaise: 0,
          igstPaise: 0,
          totalTaxPaise: 0,
        };
        prev.quantity += item.quantity;
        prev.taxablePaise += item.totalPaise;
        prev.totalTaxPaise += item.taxPaise;
        if (isIntraState) {
          const half = Math.floor(item.taxPaise / 2);
          prev.cgstPaise += half;
          prev.sgstPaise += item.taxPaise - half;
        } else {
          prev.igstPaise += item.taxPaise;
        }
        hsnMap.set(key, prev);
      }
    }

    return apiSuccess({
      range,
      summary: {
        totalOrders: channels.WEB.orders + channels.POS.orders,
        totalRevenuePaise: channels.WEB.revenuePaise + channels.POS.revenuePaise,
        totalTaxPaise: channels.WEB.taxPaise + channels.POS.taxPaise,
        web: channels.WEB,
        pos: channels.POS,
      },
      sections: Array.from(sectionMap.values()).sort((a, b) => b.revenuePaise - a.revenuePaise),
      employees: Array.from(employeeMap.values())
        .map((e) => ({
          ...e,
          avgBillPaise: e.bills > 0 ? Math.round(e.revenuePaise / e.bills) : 0,
        }))
        .sort((a, b) => b.revenuePaise - a.revenuePaise),
      payments: Array.from(paymentMap.values()).sort((a, b) => b.amountPaise - a.amountPaise),
      hsnSummary: Array.from(hsnMap.values()).sort((a, b) => b.taxablePaise - a.taxablePaise),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
