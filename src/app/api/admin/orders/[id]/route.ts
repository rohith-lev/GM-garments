import type { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { recalculateProductMetrics } from "@/lib/catalog/aggregates";
import { assertSameOrigin } from "@/lib/security/origin";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { writeAuditLog } from "@/lib/admin/audit";
import { NotFoundError } from "@/lib/utils/errors";
import { serializeAdminOrder } from "@/lib/orders/admin-order-serializer";
import type { OrderStatus } from "@prisma/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

const updateOrderSchema = z.object({
  status: z
    .enum([
      "PENDING_PAYMENT",
      "PAID",
      "PACKED",
      "SHIPPED",
      "OUT_FOR_DELIVERY",
      "DELIVERED",
      "CANCELLED",
      "REFUNDED",
    ])
    .optional(),
  carrier: z.string().trim().max(100).optional().nullable(),
  trackingNumber: z.string().trim().max(100).optional().nullable(),
  trackingUrl: z.string().trim().max(500).optional().nullable(),
  cancelReason: z.string().trim().max(250).optional().nullable(),
  internalNote: z.string().trim().max(1000).optional().nullable(),
});

export async function GET(request: NextRequest, { params }: Params) {
  try {
    await requireAdminActor(request, "orders.view");
    const { id } = await params;

    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        items: true,
        user: { select: { id: true, name: true, phone: true, email: true } },
        payments: true,
        statusHistory: { orderBy: { createdAt: "asc" } },
      },
    });

    if (!order) throw new NotFoundError("Order not found.");
    return apiSuccess({ order: serializeAdminOrder(order) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "orders.manage");
    const { id } = await params;
    const body = await readJson(request);
    const parsed = updateOrderSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    const existing = await prisma.order.findUnique({
      where: { id },
      include: { items: true },
    });
    if (!existing) throw new NotFoundError("Order not found.");

    const updateData: any = {};
    const now = new Date();

    if (parsed.data.status && parsed.data.status !== existing.status) {
      updateData.status = parsed.data.status as OrderStatus;
      if (parsed.data.status === "PACKED" && !existing.packedAt) updateData.packedAt = now;
      if (parsed.data.status === "SHIPPED" && !existing.shippedAt) updateData.shippedAt = now;
      if (parsed.data.status === "DELIVERED" && !existing.deliveredAt) updateData.deliveredAt = now;
      if (parsed.data.status === "CANCELLED" && !existing.cancelledAt) updateData.cancelledAt = now;
    }

    if (parsed.data.carrier !== undefined) updateData.carrier = parsed.data.carrier;
    if (parsed.data.trackingNumber !== undefined) updateData.trackingNumber = parsed.data.trackingNumber;
    if (parsed.data.trackingUrl !== undefined) updateData.trackingUrl = parsed.data.trackingUrl;
    if (parsed.data.cancelReason !== undefined) updateData.cancelReason = parsed.data.cancelReason;
    if (parsed.data.internalNote !== undefined) updateData.internalNote = parsed.data.internalNote;

    const shouldRestock =
      (parsed.data.status === "CANCELLED" || parsed.data.status === "REFUNDED") &&
      existing.status !== "CANCELLED" &&
      existing.status !== "REFUNDED" &&
      existing.status !== "PENDING_PAYMENT";

    const updatedOrder = await prisma.$transaction(async (tx) => {
      const order = await tx.order.update({
        where: { id },
        data: updateData,
        include: {
          items: true,
          user: { select: { id: true, name: true, phone: true, email: true } },
          payments: true,
          statusHistory: { orderBy: { createdAt: "asc" } },
        },
      });

      if (parsed.data.status && parsed.data.status !== existing.status) {
        await tx.orderStatusHistory.create({
          data: {
            orderId: id,
            fromStatus: existing.status,
            toStatus: parsed.data.status as OrderStatus,
            note: parsed.data.internalNote || `Status updated to ${parsed.data.status} by admin`,
            changedById: actor.id,
          },
        });
      }

      // Restock garments back into on-hand inventory upon order cancellation/refund
      if (shouldRestock) {
        const restockedProductIds = new Set<string>();
        for (const item of existing.items) {
          if (item.variantId) {
            await tx.inventory.updateMany({
              where: { variantId: item.variantId },
              data: {
                onHand: { increment: item.quantity },
              },
            });
          }
          if (item.productId) {
            restockedProductIds.add(item.productId);
          }
        }
        for (const productId of restockedProductIds) {
          await recalculateProductMetrics(productId, tx);
        }
      }

      return order;
    });

    await writeAuditLog({
      actorId: actor.id,
      action: "order.statusChange" as any,
      entityType: "Order",
      entityId: id,
      before: existing as any,
      after: updatedOrder as any,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    try {
      revalidatePath("/admin/orders");
      revalidatePath(`/admin/orders/${id}`);
      revalidatePath("/account");
      revalidatePath(`/account/orders/${id}`);
      revalidatePath("/", "layout");
    } catch {}

    return apiSuccess({ order: serializeAdminOrder(updatedOrder) });
  } catch (error) {
    return handleApiError(error);
  }
}
