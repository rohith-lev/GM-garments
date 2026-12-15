import type { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { hasPermission } from "@/lib/auth/permissions";
import { recalculateProductMetrics, recalculateProductSold } from "@/lib/catalog/aggregates";
import { assertSameOrigin } from "@/lib/security/origin";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { writeAuditLog } from "@/lib/admin/audit";
import { AppError, ForbiddenError, NotFoundError } from "@/lib/utils/errors";
import { serializeAdminOrder } from "@/lib/orders/admin-order-serializer";
import type { OrderStatus } from "@prisma/client";

const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING_PAYMENT: ["CANCELLED", "EXPIRED", "PAYMENT_FAILED"],
  PAYMENT_FAILED: ["CANCELLED"],
  EXPIRED: ["CANCELLED"],
  PAID: ["PACKED", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED", "REFUNDED"],
  PACKED: ["SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED", "REFUNDED"],
  SHIPPED: ["OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED", "REFUNDED"],
  OUT_FOR_DELIVERY: ["DELIVERED", "CANCELLED", "REFUNDED"],
  DELIVERED: ["RETURN_REQUESTED", "RETURNED", "REFUNDED"],
  RETURN_REQUESTED: ["RETURNED", "REFUNDED"],
  RETURNED: ["REFUNDED"],
  CANCELLED: [],
  REFUNDED: [],
};

const PAID_RESTOCKABLE_STATUSES = new Set<OrderStatus>([
  "PAID",
  "PACKED",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "RETURN_REQUESTED",
  "RETURNED",
]);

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
  trackingUrl: z
    .string()
    .trim()
    .max(500)
    .refine(
      (u) => /^https?:\/\//i.test(u) || (u.startsWith("/") && !u.startsWith("//")),
      "Tracking URL must start with http(s):// or /",
    )
    .optional()
    .nullable(),
  cancelReason: z.string().trim().max(250).optional().nullable(),
  internalNote: z.string().trim().max(1000).optional().nullable(),
});

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const actor = await requireAdminActor(request, "orders.view");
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
    const canViewPayments = hasPermission(actor.role, "payments.view");
    return apiSuccess({
      order: serializeAdminOrder(canViewPayments ? order : { ...order, payments: [] }),
    });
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

    const nextStatus = parsed.data.status as OrderStatus | undefined;
    if (nextStatus === "REFUNDED" && !hasPermission(actor.role, "refunds.manage")) {
      throw new ForbiddenError("Refund permission is required to mark an order as refunded.");
    }

    const { existing, updatedOrder } = await prisma.$transaction(async (tx) => {
      const current = await tx.order.findUnique({
        where: { id },
        include: {
          items: true,
          reservations: { where: { status: "ACTIVE" } },
        },
      });
      if (!current) throw new NotFoundError("Order not found.");

      const updateData: Record<string, unknown> = {};
      const now = new Date();

      if (nextStatus && nextStatus !== current.status) {
        const allowed = ALLOWED_ORDER_TRANSITIONS[current.status] ?? [];
        if (!allowed.includes(nextStatus)) {
          throw new AppError(
            422,
            "INVALID_STATUS_TRANSITION",
            `Cannot transition order from ${current.status} to ${nextStatus}.`,
          );
        }

        updateData.status = nextStatus;
        if (nextStatus === "PACKED" && !current.packedAt) updateData.packedAt = now;
        if (nextStatus === "SHIPPED" && !current.shippedAt) updateData.shippedAt = now;
        if (nextStatus === "DELIVERED" && !current.deliveredAt) updateData.deliveredAt = now;
        if (nextStatus === "CANCELLED" && !current.cancelledAt) updateData.cancelledAt = now;
      }

      if (parsed.data.carrier !== undefined) updateData.carrier = parsed.data.carrier;
      if (parsed.data.trackingNumber !== undefined) updateData.trackingNumber = parsed.data.trackingNumber;
      if (parsed.data.trackingUrl !== undefined) updateData.trackingUrl = parsed.data.trackingUrl;
      if (parsed.data.cancelReason !== undefined) updateData.cancelReason = parsed.data.cancelReason;
      if (parsed.data.internalNote !== undefined) updateData.internalNote = parsed.data.internalNote;

      const isCancelOrRefund = nextStatus === "CANCELLED" || nextStatus === "REFUNDED";
      const shouldRestockOnHand =
        isCancelOrRefund && PAID_RESTOCKABLE_STATUSES.has(current.status);
      const shouldReleaseReservations =
        isCancelOrRefund && current.status === "PENDING_PAYMENT" && current.reservations.length > 0;

      // Atomic compare-and-swap on status prevents concurrent double-restocking
      const claimed = await tx.order.updateMany({
        where: { id, status: current.status },
        data: updateData,
      });
      if (claimed.count === 0) {
        throw new AppError(409, "CONCURRENT_MODIFICATION", "Order status changed concurrently. Please refresh and retry.");
      }

      const order = await tx.order.findUniqueOrThrow({
        where: { id },
        include: {
          items: true,
          user: { select: { id: true, name: true, phone: true, email: true } },
          payments: true,
          statusHistory: { orderBy: { createdAt: "asc" } },
        },
      });

      if (nextStatus && nextStatus !== current.status) {
        await tx.orderStatusHistory.create({
          data: {
            orderId: id,
            fromStatus: current.status,
            toStatus: nextStatus,
            note: parsed.data.internalNote || `Status updated to ${nextStatus} by admin`,
            changedById: actor.id,
          },
        });
      }

      // Release reserved stock if cancelling an unpaid order
      if (shouldReleaseReservations) {
        const affectedProductIds = new Set<string>();
        for (const res of current.reservations) {
          await tx.inventory.updateMany({
            where: { variantId: res.variantId, reserved: { gte: res.quantity } },
            data: { reserved: { decrement: res.quantity } },
          });
        }
        await tx.stockReservation.updateMany({
          where: { orderId: id, status: "ACTIVE" },
          data: { status: "RELEASED", releasedAt: now },
        });
        for (const item of current.items) {
          if (item.productId) affectedProductIds.add(item.productId);
        }
        for (const productId of affectedProductIds) {
          await recalculateProductMetrics(productId, tx);
        }
      }

      // Restock garments back into on-hand inventory upon cancellation/refund of a paid order
      if (shouldRestockOnHand) {
        const restockedProductIds = new Set<string>();
        for (const item of current.items) {
          if (item.variantId) {
            await tx.inventory.updateMany({
              where: { variantId: item.variantId },
              data: {
                onHand: { increment: item.quantity },
              },
            });
            await tx.stockMovement.create({
              data: {
                variantId: item.variantId,
                type: "RETURN",
                quantity: item.quantity,
                referenceType: "ORDER",
                referenceId: id,
                note: `Order ${current.number} marked ${nextStatus} by admin`,
                actorId: actor.id,
              },
            });
          }
          if (item.productId) {
            restockedProductIds.add(item.productId);
          }
        }
        for (const productId of restockedProductIds) {
          await recalculateProductMetrics(productId, tx);
          await recalculateProductSold(productId, tx);
        }
      }

      return { existing: current, updatedOrder: order };
    });

    await writeAuditLog({
      actorId: actor.id,
      action: "order.statusChange",
      entityType: "Order",
      entityId: id,
      before: {
        status: existing.status,
        carrier: existing.carrier,
        trackingNumber: existing.trackingNumber,
        trackingUrl: existing.trackingUrl,
        cancelReason: existing.cancelReason,
        internalNote: existing.internalNote,
      },
      after: {
        status: updatedOrder.status,
        carrier: updatedOrder.carrier,
        trackingNumber: updatedOrder.trackingNumber,
        trackingUrl: updatedOrder.trackingUrl,
        cancelReason: updatedOrder.cancelReason,
        internalNote: updatedOrder.internalNote,
      },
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

    const canViewPayments = hasPermission(actor.role, "payments.view");
    return apiSuccess({
      order: serializeAdminOrder(canViewPayments ? updatedOrder : { ...updatedOrder, payments: [] }),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
