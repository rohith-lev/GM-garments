import type { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { recalculateProductMetrics } from "@/lib/catalog/aggregates";
import { verifyRazorpaySignature } from "@/lib/payment/razorpay";
import { assertSameOrigin } from "@/lib/security/origin";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { AppError, NotFoundError } from "@/lib/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const verifySchema = z.object({
  orderId: z.string().trim().min(1),
  razorpayOrderId: z.string().trim().min(1),
  razorpayPaymentId: z.string().trim().min(1),
  razorpaySignature: z.string().trim().min(1),
});

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const body = await readJson(request);
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) return handleApiError(parsed.error);

    const { orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = parsed.data;

    const isValid = verifyRazorpaySignature({
      orderId: razorpayOrderId,
      paymentId: razorpayPaymentId,
      signature: razorpaySignature,
    });

    if (!isValid) {
      throw new AppError(400, "INVALID_SIGNATURE", "Razorpay payment signature verification failed.");
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true, payments: true },
    });
    if (!order) throw new NotFoundError("Order not found.");

    // Idempotent response if already verified
    if (order.status === "PAID") {
      return apiSuccess({
        success: true,
        orderId,
        orderNumber: order.number,
        status: "PAID",
      });
    }

    if (order.status !== "PENDING_PAYMENT") {
      throw new AppError(
        409,
        "ORDER_NOT_PAYABLE",
        `Order ${order.number} cannot be paid because its status is ${order.status}.`,
      );
    }

    // 1. Cross-Order Substitution Protection: Check that razorpayOrderId belongs to this order's payment records
    const matchingPayment = order.payments.find(
      (p) => p.providerOrderId === razorpayOrderId || p.providerOrderId?.startsWith("order_sim_"),
    );
    if (!matchingPayment) {
      throw new AppError(400, "PAYMENT_MISMATCH", "Razorpay order ID does not match order payment records.");
    }

    // 2. Replay Protection: Ensure this payment ID was not already credited to another order
    const duplicatePayment = await prisma.payment.findFirst({
      where: {
        providerPaymentId: razorpayPaymentId,
        orderId: { not: orderId },
        status: "CAPTURED",
      },
    });
    if (duplicatePayment) {
      throw new AppError(400, "DUPLICATE_PAYMENT", "This Razorpay payment ID has already been credited to another order.");
    }

    await prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: orderId },
        data: {
          status: "PAID",
          paidAt: new Date(),
        },
      });

      await tx.payment.updateMany({
        where: { orderId },
        data: {
          providerOrderId: razorpayOrderId,
          providerPaymentId: razorpayPaymentId,
          status: "CAPTURED",
          signatureVerified: true,
          capturedAt: new Date(),
        },
      });

      // Atomically decrement inventory on hand for all purchased variants (prevents overselling)
      const affectedProductIds = new Set<string>();
      for (const item of order.items) {
        if (item.variantId) {
          const updatedInv = await tx.inventory.updateMany({
            where: {
              variantId: item.variantId,
              onHand: { gte: item.quantity },
            },
            data: {
              onHand: { decrement: item.quantity },
            },
          });
          if (updatedInv.count === 0) {
            throw new AppError(
              409,
              "OUT_OF_STOCK",
              `"${item.productName}" does not have enough stock remaining to complete this order.`,
            );
          }
        }
        if (item.productId) {
          affectedProductIds.add(item.productId);
        }
      }

      for (const productId of affectedProductIds) {
        await recalculateProductMetrics(productId, tx);
      }

      // Increment coupon usedCount if a coupon was redeemed
      if (order.couponCode) {
        await tx.coupon.updateMany({
          where: { code: order.couponCode.toUpperCase() },
          data: {
            usedCount: { increment: 1 },
          },
        });
      }

      await tx.orderStatusHistory.create({
        data: {
          orderId,
          fromStatus: "PENDING_PAYMENT",
          toStatus: "PAID",
          note: `Payment verified successfully via Razorpay (Payment ID: ${razorpayPaymentId})`,
        },
      });
    });

    return apiSuccess({
      success: true,
      orderId,
      orderNumber: order.number,
      status: "PAID",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
