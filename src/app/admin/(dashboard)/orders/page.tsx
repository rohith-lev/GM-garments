import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";
import { serializeAdminOrder } from "@/lib/orders/admin-order-serializer";
import {
  OrdersClientManager,
  type OrderData,
} from "@/components/admin/orders-client-manager";

export const metadata: Metadata = {
  title: "Orders Management",
};

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ orderId?: string; search?: string }>;
}) {
  await requireAdmin("orders.view");
  const params = await searchParams;

  const rawOrders = await prisma.order.findMany({
    where: {
      status: { not: "PENDING_PAYMENT" },
    },
    include: {
      items: true,
      user: { select: { id: true, name: true, phone: true, email: true } },
      billedBy: { select: { id: true, name: true } },
      section: { select: { id: true, name: true, code: true } },
      terminal: { select: { id: true, name: true, code: true } },
      payments: {
        select: {
          id: true,
          provider: true,
          status: true,
          amountPaise: true,
          capturedAt: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const orders: OrderData[] = rawOrders.map(serializeAdminOrder) as OrderData[];

  return (
    <div className="space-y-6">
      <OrdersClientManager
        initialOrders={orders}
        initialOrderId={params.orderId}
        initialSearch={params.search}
      />
    </div>
  );
}
