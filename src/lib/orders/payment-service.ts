import "server-only";

import { prisma } from "@/lib/db";
import { recalculateProductMetrics, recalculateProductSold } from "@/lib/catalog/aggregates";
import { AppError, NotFoundError } from "@/lib/utils/errors";

export type CompleteOrderPaymentInput = {
  orderId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  signatureVerified: boolean;
  method?: string;
  source: "verify_endpoint" | "razorpay_webhook";
};

export async function completeOrderPayment(input: CompleteOrderPaymentInput): Promise<{
  alreadyPaid: boolean;
  orderId: string;
  orderNumber: string;
}> {
  const { orderId, razorpayOrderId, razorpayPaymentId, signatureVerified, method, source } = input;

  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        payments: true,
        reservations: { where: { status: "ACTIVE" } },
      },
    });

    if (!order) {
      throw new NotFoundError("Order not found.");
    }

    if (order.status === "PAID") {
      return {
        alreadyPaid: true,
        orderId: order.id,
        orderNumber: order.number,
      };
    }

    if (
      order.status === "PENDING_PAYMENT" &&
      order.reservedUntil &&
      order.reservedUntil.getTime() + 90_000 <= Date.now()
    ) {
      throw new AppError(
        409,
        "ORDER_EXPIRED",
        `Order ${order.number} payment reservation window has expired.`,
      );
    }

    // Strict payment matching: providerOrderId must match razorpayOrderId exactly
    const matchingPayment = order.payments.find((p) => p.providerOrderId === razorpayOrderId);
    if (!matchingPayment) {
      throw new AppError(400, "PAYMENT_MISMATCH", "Razorpay order ID does not match order payment records.");
    }

    // Replay protection inside transaction
    const duplicatePayment = await tx.payment.findFirst({
      where: {
        providerPaymentId: razorpayPaymentId,
        orderId: { not: orderId },
        status: "CAPTURED",
      },
    });
    if (duplicatePayment) {
      throw new AppError(400, "DUPLICATE_PAYMENT", "This Razorpay payment ID has already been credited to another order.");
    }

    // Atomic state claim prevents concurrent /verify + webhook double-processing
    const claimed = await tx.order.updateMany({
      where: {
        id: orderId,
        status: "PENDING_PAYMENT",
      },
      data: {
        status: "PAID",
        paidAt: new Date(),
      },
    });

    if (claimed.count === 0) {
      const latest = await tx.order.findUnique({
        where: { id: orderId },
        select: { status: true, number: true },
      });
      if (latest?.status === "PAID") {
        return {
          alreadyPaid: true,
          orderId,
          orderNumber: latest.number,
        };
      }
      throw new AppError(
        409,
        "ORDER_NOT_PAYABLE",
        `Order ${order.number} cannot be paid because its status is ${latest?.status ?? order.status}.`,
      );
    }

    await tx.payment.update({
      where: { id: matchingPayment.id },
      data: {
        providerOrderId: razorpayOrderId,
        providerPaymentId: razorpayPaymentId,
        status: "CAPTURED",
        signatureVerified,
        ...(method ? { method } : {}),
        capturedAt: new Date(),
      },
    });

    // Aggregate quantities by variantId in case multiple items reference the same variant
    const qtyByVariant = new Map<string, { qty: number; productName: string }>();
    const affectedProductIds = new Set<string>();
    for (const item of order.items) {
      if (item.variantId) {
        const current = qtyByVariant.get(item.variantId);
        qtyByVariant.set(item.variantId, {
          qty: (current?.qty ?? 0) + item.quantity,
          productName: item.productName,
        });
      }
      if (item.productId) {
        affectedProductIds.add(item.productId);
      }
    }

    const reservedByVariant = new Map<string, number>();
    for (const res of order.reservations) {
      reservedByVariant.set(res.variantId, (reservedByVariant.get(res.variantId) ?? 0) + res.quantity);
    }

    for (const [variantId, info] of qtyByVariant.entries()) {
      const reservedQty = reservedByVariant.get(variantId) ?? 0;
      const updatedInv = await tx.inventory.updateMany({
        where: {
          variantId,
          onHand: { gte: info.qty },
          ...(reservedQty > 0 ? { reserved: { gte: reservedQty } } : {}),
        },
        data: {
          onHand: { decrement: info.qty },
          ...(reservedQty > 0 ? { reserved: { decrement: reservedQty } } : {}),
        },
      });

      if (updatedInv.count === 0) {
        throw new AppError(
          409,
          "OUT_OF_STOCK",
          `"${info.productName}" does not have enough stock remaining to complete this order.`,
        );
      }

      await tx.stockMovement.create({
        data: {
          variantId,
          type: "SALE",
          quantity: -info.qty,
          referenceType: "ORDER",
          referenceId: order.id,
          note: `Order ${order.number} paid (${source})`,
        },
      });
    }

    if (order.reservations.length > 0) {
      await tx.stockReservation.updateMany({
        where: { orderId: order.id, status: "ACTIVE" },
        data: { status: "CONSUMED", consumedAt: new Date() },
      });
    }

    for (const productId of affectedProductIds) {
      await recalculateProductMetrics(productId, tx);
      await recalculateProductSold(productId, tx);
    }

    // Atomically enforce and increment coupon usedCount if a coupon was redeemed
    if (order.couponCode) {
      const normalizedCode = order.couponCode.toUpperCase();
      const coupon = await tx.coupon.findUnique({
        where: { code: normalizedCode },
      });

      if (coupon) {
        if (coupon.maxUses !== null) {
          const couponUpdate = await tx.coupon.updateMany({
            where: {
              id: coupon.id,
              usedCount: { lt: coupon.maxUses },
            },
            data: { usedCount: { increment: 1 } },
          });
          if (couponUpdate.count === 0) {
            throw new AppError(409, "COUPON_EXHAUSTED", `Coupon ${normalizedCode} has reached its usage limit.`);
          }
        } else {
          await tx.coupon.update({
            where: { id: coupon.id },
            data: { usedCount: { increment: 1 } },
          });
        }

        if (coupon.maxUsesPerUser !== null) {
          await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${order.userId} FOR UPDATE`;
          const userUsageCount = await tx.order.count({
            where: {
              id: { not: order.id },
              userId: order.userId,
              couponCode: normalizedCode,
              status: { notIn: ["PENDING_PAYMENT", "PAYMENT_FAILED", "EXPIRED", "CANCELLED"] },
            },
          });
          if (userUsageCount >= coupon.maxUsesPerUser) {
            throw new AppError(
              409,
              "COUPON_USER_LIMIT",
              `You have already used coupon ${normalizedCode} the maximum allowed times.`,
            );
          }
        }
      }
    }

    await tx.orderStatusHistory.create({
      data: {
        orderId: order.id,
        fromStatus: "PENDING_PAYMENT",
        toStatus: "PAID",
        note: `Payment verified via ${source} (Payment ID: ${razorpayPaymentId})`,
      },
    });

    return {
      alreadyPaid: false,
      orderId: order.id,
      orderNumber: order.number,
    };
  });
}

export async function failOrderPayment(input: {
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  reason?: string;
}): Promise<{ updated: boolean; orderId?: string }> {
  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findFirst({
      where: { providerOrderId: input.razorpayOrderId },
      include: {
        order: {
          select: { id: true, status: true, reservedUntil: true },
        },
      },
    });

    if (!payment || payment.status === "CAPTURED" || payment.order.status !== "PENDING_PAYMENT") {
      return { updated: false };
    }

    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: "FAILED",
        ...(input.razorpayPaymentId ? { providerPaymentId: input.razorpayPaymentId } : {}),
        failureReason: input.reason || "Payment failed at gateway.",
      },
    });

    await tx.orderStatusHistory.create({
      data: {
        orderId: payment.orderId,
        fromStatus: "PENDING_PAYMENT",
        toStatus: "PENDING_PAYMENT",
        note: `Payment attempt failed (${input.reason || "gateway declined"}); awaiting retry before reservation expiry.`,
      },
    });

    return { updated: true, orderId: payment.orderId };
  });
}

export async function releaseExpiredReservations(limit = 50): Promise<{ expiredOrders: number }> {
  // Keep a 2-minute grace window so last-second captures can complete without racing expiry
  const cutoff = new Date(Date.now() - 2 * 60 * 1000);
  const expiredOrders = await prisma.order.findMany({
    where: {
      status: "PENDING_PAYMENT",
      reservedUntil: { lte: cutoff },
    },
    select: { id: true, number: true },
    take: limit,
    orderBy: { reservedUntil: "asc" },
  });

  let expiredCount = 0;

  for (const ord of expiredOrders) {
    const didExpire = await prisma.$transaction(async (tx) => {
      const claimed = await tx.order.updateMany({
        where: { id: ord.id, status: "PENDING_PAYMENT" },
        data: { status: "EXPIRED" },
      });
      if (claimed.count === 0) return false;

      const reservations = await tx.stockReservation.findMany({
        where: { orderId: ord.id, status: "ACTIVE" },
      });

      const items = await tx.orderItem.findMany({
        where: { orderId: ord.id },
        select: { productId: true },
      });

      for (const res of reservations) {
        await tx.inventory.updateMany({
          where: { variantId: res.variantId, reserved: { gte: res.quantity } },
          data: { reserved: { decrement: res.quantity } },
        });
      }

      if (reservations.length > 0) {
        await tx.stockReservation.updateMany({
          where: { orderId: ord.id, status: "ACTIVE" },
          data: { status: "EXPIRED", releasedAt: new Date() },
        });
      }

      const productIds = new Set(items.map((i) => i.productId).filter(Boolean) as string[]);
      for (const productId of productIds) {
        await recalculateProductMetrics(productId, tx);
      }

      await tx.orderStatusHistory.create({
        data: {
          orderId: ord.id,
          fromStatus: "PENDING_PAYMENT",
          toStatus: "EXPIRED",
          note: "Payment window expired; reserved stock released.",
        },
      });

      return true;
    });

    if (didExpire) expiredCount += 1;
  }

  return { expiredOrders: expiredCount };
}
