import type { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { hasPermission } from "@/lib/auth/permissions";
import { apiSuccess, handleApiError } from "@/lib/utils/api";
import { serializeAdminOrder } from "@/lib/orders/admin-order-serializer";
import type { OrderStatus } from "@prisma/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireAdminActor(request, "orders.view");
    const canViewPayments = hasPermission(actor.role, "payments.view");
    const { searchParams } = request.nextUrl;
    const status = searchParams.get("status") as OrderStatus | null;
    const channel = searchParams.get("channel");
    const search = searchParams.get("search")?.trim();

    const where: any = {};
    if (status && status !== ("ALL" as any)) {
      where.status = status;
    } else {
      where.status = { not: "PENDING_PAYMENT" };
    }

    if (channel === "WEB" || channel === "POS") {
      where.channel = channel;
    }

    if (search) {
      where.OR = [
        { number: { contains: search, mode: "insensitive" } },
        { phone: { contains: search } },
        { email: { contains: search, mode: "insensitive" } },
        { user: { name: { contains: search, mode: "insensitive" } } },
        { trackingNumber: { contains: search, mode: "insensitive" } },
      ];
    }

    const rawOrders = await prisma.order.findMany({
      where,
      include: {
        items: true,
        user: { select: { id: true, name: true, phone: true, email: true } },
        billedBy: { select: { id: true, name: true } },
        section: { select: { id: true, name: true, code: true } },
        terminal: { select: { id: true, name: true, code: true } },
        payments: { select: { id: true, provider: true, status: true, amountPaise: true, capturedAt: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    const orders = rawOrders.map((o) =>
      serializeAdminOrder(canViewPayments ? o : { ...o, payments: [] }),
    );

    return apiSuccess({ orders });
  } catch (error) {
    return handleApiError(error);
  }
}
