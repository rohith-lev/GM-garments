import type { NextRequest } from "next/server";

import { requireAdminActor } from "@/lib/admin/actor";
import { prisma } from "@/lib/db";
import { apiSuccess, handleApiError } from "@/lib/utils/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireAdminActor(request, "orders.view");

    const sinceParam = request.nextUrl.searchParams.get("since");
    const serverTime = new Date();

    if (!sinceParam) {
      return apiSuccess({
        serverTime: serverTime.toISOString(),
        orders: [],
      });
    }

    const sinceDate = new Date(sinceParam);
    if (Number.isNaN(sinceDate.getTime())) {
      return apiSuccess({
        serverTime: serverTime.toISOString(),
        orders: [],
      });
    }

    const rawOrders = await prisma.order.findMany({
      where: {
        status: "PAID",
        OR: [
          { paidAt: { gt: sinceDate } },
          { createdAt: { gt: sinceDate } },
        ],
      },
      select: {
        id: true,
        number: true,
        totalPaise: true,
        phone: true,
        paidAt: true,
        createdAt: true,
        user: { select: { name: true } },
        _count: { select: { items: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    });

    return apiSuccess({
      serverTime: serverTime.toISOString(),
      orders: rawOrders.map((o) => ({
        id: o.id,
        number: o.number,
        totalPaise: o.totalPaise,
        itemCount: o._count.items,
        customerName: o.user?.name || "Customer",
        phone: o.phone || "",
        paidAt: (o.paidAt ?? o.createdAt).toISOString(),
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

