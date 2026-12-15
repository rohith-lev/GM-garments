import type { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { env, isProduction } from "@/lib/env";
import { getCustomerSession } from "@/lib/auth/session";
import { completeOrderPayment } from "@/lib/orders/payment-service";
import {
  captureRazorpayPayment,
  fetchRazorpayPayment,
  verifyOrderAccessToken,
  verifyRazorpaySignature,
} from "@/lib/payment/razorpay";
import { assertSameOrigin } from "@/lib/security/origin";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { requestMeta } from "@/lib/security/request-meta";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { AppError, ForbiddenError, NotFoundError } from "@/lib/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const verifySchema = z.object({
  orderId: z.string().trim().min(1),
  razorpayOrderId: z.string().trim().min(1),
  razorpayPaymentId: z.string().trim().min(1),
  razorpaySignature: z.string().trim().min(1),
  orderAccessToken: z.string().trim().min(16).optional(),
});

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);

    const meta = requestMeta(request);
    await consumeRateLimit({
      key: `rzp:verify:ip:${meta.rateLimitKey}`,
      limit: 20,
      windowSeconds: 60,
    });

    const body = await readJson(request);
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) return handleApiError(parsed.error);

    const { orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature, orderAccessToken } =
      parsed.data;

    await consumeRateLimit({
      key: `rzp:verify:order:${orderId}`,
      limit: 10,
      windowSeconds: 60,
    });

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        number: true,
        userId: true,
        status: true,
        totalPaise: true,
        reservedUntil: true,
      },
    });
    if (!order) throw new NotFoundError("Order not found.");

    const session = await getCustomerSession();
    const hasValidAccessToken = verifyOrderAccessToken(order.id, order.number, orderAccessToken);

    if (session?.user) {
      if (order.userId !== session.user.id && !hasValidAccessToken) {
        throw new ForbiddenError("You do not have permission to verify payment for this order.");
      }
    } else if (!hasValidAccessToken) {
      throw new ForbiddenError("Order authorization token is required to verify payment.");
    }

    if (order.status === "PAID") {
      return apiSuccess({
        success: true,
        orderId: order.id,
        orderNumber: order.number,
        status: "PAID",
      });
    }

    if (env.PAUSE_RAZORPAY && isProduction) {
      throw new AppError(
        503,
        "PAYMENT_GATEWAY_PAUSED",
        "Online payments are temporarily paused while payment gateway verification is in progress.",
      );
    }

    if (
      order.status === "PENDING_PAYMENT" &&
      order.reservedUntil &&
      order.reservedUntil.getTime() + 90_000 <= Date.now()
    ) {
      throw new AppError(
        409,
        "ORDER_EXPIRED",
        "Your payment reservation window has expired. Please start checkout again.",
      );
    }

    const isValid = verifyRazorpaySignature({
      orderId: razorpayOrderId,
      paymentId: razorpayPaymentId,
      signature: razorpaySignature,
    });

    if (!isValid) {
      throw new AppError(400, "INVALID_SIGNATURE", "Razorpay payment signature verification failed.");
    }

    let verifiedMethod: string | undefined;
    if (!env.PAUSE_RAZORPAY) {
      let rzpPayment = await fetchRazorpayPayment(razorpayPaymentId);
      if (rzpPayment.order_id !== razorpayOrderId) {
        throw new AppError(400, "PAYMENT_ORDER_MISMATCH", "Razorpay payment does not belong to this order.");
      }
      if (rzpPayment.amount !== order.totalPaise || rzpPayment.currency !== "INR") {
        throw new AppError(400, "PAYMENT_AMOUNT_MISMATCH", "Captured payment amount does not match order total.");
      }
      if (rzpPayment.status === "authorized") {
        rzpPayment = await captureRazorpayPayment(razorpayPaymentId, order.totalPaise, "INR");
      }
      if (rzpPayment.status !== "captured") {
        throw new AppError(
          400,
          "PAYMENT_NOT_CAPTURED",
          `Razorpay payment status is ${rzpPayment.status}.`,
        );
      }
      verifiedMethod = rzpPayment.method;
    }

    const result = await completeOrderPayment({
      orderId,
      razorpayOrderId,
      razorpayPaymentId,
      signatureVerified: true,
      method: verifiedMethod,
      source: "verify_endpoint",
    });

    return apiSuccess({
      success: true,
      orderId: result.orderId,
      orderNumber: result.orderNumber,
      status: "PAID",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
