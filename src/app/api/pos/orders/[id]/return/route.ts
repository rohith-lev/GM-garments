import type { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { writeAuditLog } from "@/lib/admin/audit";
import { recalculateProductMetrics, recalculateProductSold } from "@/lib/catalog/aggregates";
import { requirePosActor } from "@/lib/pos/auth";
import { handlePosOptions, withPosCors } from "@/lib/pos/cors";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { requestMeta } from "@/lib/security/request-meta";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { AppError, NotFoundError } from "@/lib/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const posReturnSchema = z.object({
  items: z
    .array(
      z.object({
        orderItemId: z.string().trim().min(1),
        quantity: z.coerce.number().int().min(1).max(99),
      }),
    )
    .min(1, "Select at least one item to return."),
  reason: z.string().trim().min(2, "Enter return reason.").max(200),
  note: z.string().trim().max(400).optional(),
});

type Params = { params: Promise<{ id: string }> };

export function OPTIONS(request: NextRequest) {
  return handlePosOptions(request);
}

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const actor = await requirePosActor(request, "returns.manage");
    const meta = requestMeta(request);
    await consumeRateLimit({
      key: `pos:return:${actor.id}`,
      limit: 30,
      windowSeconds: 60,
    });

    const { id } = await params;
    const body = await readJson(request);
    const parsed = posReturnSchema.safeParse(body);
    if (!parsed.success) {
      return withPosCors(request, handleApiError(parsed.error));
    }

    const requestedByItem = new Map<string, number>();
    for (const reqItem of parsed.data.items) {
      requestedByItem.set(
        reqItem.orderItemId,
        (requestedByItem.get(reqItem.orderItemId) ?? 0) + reqItem.quantity,
      );
    }

    const now = new Date();
    const result = await prisma.$transaction(async (tx) => {
      const targetOrder = await tx.order.findFirst({
        where: {
          OR: [{ id }, { number: id }],
          channel: "POS",
        },
        select: { id: true },
      });
      if (!targetOrder) {
        throw new NotFoundError("POS order not found.");
      }

      // Lock the Order row to serialize concurrent return requests (prevents TOCTOU over-returns)
      await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${targetOrder.id} FOR UPDATE`;

      const order = await tx.order.findUnique({
        where: { id: targetOrder.id },
        include: {
          items: true,
          returnRequests: {
            where: { status: { not: "REJECTED" } },
            include: { items: true },
          },
        },
      });
      if (!order) {
        throw new NotFoundError("POS order not found.");
      }

      if (!["PAID", "DELIVERED", "RETURNED"].includes(order.status)) {
        throw new AppError(
          409,
          "ORDER_NOT_RETURNABLE",
          `Order ${order.number} cannot be returned in status ${order.status}.`,
        );
      }

      const returnedQtyByItem = new Map<string, number>();
      for (const rr of order.returnRequests) {
        for (const ri of rr.items) {
          returnedQtyByItem.set(
            ri.orderItemId,
            (returnedQtyByItem.get(ri.orderItemId) ?? 0) + ri.quantity,
          );
        }
      }

      const orderItemMap = new Map(order.items.map((item) => [item.id, item]));
      const totalItemsBasePaise = order.items.reduce((acc, item) => acc + item.totalPaise, 0);
      const previouslyReturnedPaise = order.items.reduce((acc, item) => {
        const prevQty = returnedQtyByItem.get(item.id) ?? 0;
        if (prevQty <= 0 || item.quantity <= 0) return acc;
        const share =
          totalItemsBasePaise > 0
            ? Math.round((order.totalPaise * item.totalPaise * prevQty) / (totalItemsBasePaise * item.quantity))
            : Math.round((item.totalPaise * prevQty) / item.quantity);
        return acc + share;
      }, 0);

      let refundValuePaise = 0;
      for (const [orderItemId, qty] of requestedByItem.entries()) {
        const oi = orderItemMap.get(orderItemId);
        if (!oi) {
          throw new NotFoundError("Order item not found on this POS bill.");
        }
        const alreadyReturned = returnedQtyByItem.get(orderItemId) ?? 0;
        const remainingReturnable = oi.quantity - alreadyReturned;
        if (qty > remainingReturnable) {
          throw new AppError(
            422,
            "RETURN_QTY_EXCEEDED",
            `Cannot return ${qty} of "${oi.productName}"; only ${remainingReturnable} remaining.`,
          );
        }
        const unitShare =
          totalItemsBasePaise > 0
            ? Math.round((order.totalPaise * oi.totalPaise * qty) / (totalItemsBasePaise * oi.quantity))
            : Math.round((oi.totalPaise * qty) / oi.quantity);
        refundValuePaise += unitShare;
      }

      const maxRemainingRefund = Math.max(0, order.totalPaise - previouslyReturnedPaise);
      refundValuePaise = Math.min(refundValuePaise, maxRemainingRefund);
      const returnRequest = await tx.returnRequest.create({
        data: {
          orderId: order.id,
          userId: order.userId,
          status: "COMPLETED",
          reason: parsed.data.reason,
          description: parsed.data.note || `In-store return processed by ${actor.name || actor.id}`,
          approvedAt: now,
          receivedAt: now,
          completedAt: now,
          items: {
            create: Array.from(requestedByItem.entries()).map(([orderItemId, quantity]) => ({
              orderItemId,
              quantity,
            })),
          },
        },
      });

      const affectedProductIds = new Set<string>();
      for (const [orderItemId, qty] of requestedByItem.entries()) {
        const oi = orderItemMap.get(orderItemId)!;
        if (oi.productId) affectedProductIds.add(oi.productId);
        if (oi.variantId) {
          await tx.inventory.updateMany({
            where: { variantId: oi.variantId },
            data: { onHand: { increment: qty } },
          });
          await tx.stockMovement.create({
            data: {
              variantId: oi.variantId,
              type: "RETURN",
              quantity: qty,
              referenceType: "ORDER",
              referenceId: order.id,
              note: `POS return on ${order.number}: ${parsed.data.reason}`,
              actorId: actor.id,
            },
          });
        }
      }

      for (const productId of affectedProductIds) {
        await recalculateProductMetrics(productId, tx);
        await recalculateProductSold(productId, tx);
      }

      // Check if all items on the bill have now been returned
      const allReturned = order.items.every((oi) => {
        const prev = returnedQtyByItem.get(oi.id) ?? 0;
        const curr = requestedByItem.get(oi.id) ?? 0;
        return prev + curr >= oi.quantity;
      });

      if (allReturned && order.status !== "RETURNED") {
        await tx.order.update({
          where: { id: order.id },
          data: { status: "RETURNED" },
        });
        await tx.orderStatusHistory.create({
          data: {
            orderId: order.id,
            fromStatus: order.status,
            toStatus: "RETURNED",
            changedById: actor.id,
            note: `All items returned in-store (${parsed.data.reason})`,
          },
        });
      } else {
        await tx.orderStatusHistory.create({
          data: {
            orderId: order.id,
            fromStatus: order.status,
            toStatus: order.status,
            changedById: actor.id,
            note: `Partial in-store return processed (${parsed.data.reason})`,
          },
        });
      }

      return {
        orderId: order.id,
        returnRequestId: returnRequest.id,
        orderStatus: allReturned ? "RETURNED" : order.status,
        refundValuePaise,
      };
    });

    const { orderId, ...publicResult } = result;
    await writeAuditLog({
      actorId: actor.id,
      action: "pos.order.returned",
      entityType: "Order",
      entityId: orderId,
      after: publicResult as Prisma.InputJsonValue,
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return withPosCors(request, apiSuccess(publicResult));
  } catch (error) {
    return withPosCors(request, handleApiError(error));
  }
}
