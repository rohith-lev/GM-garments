import type { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import {
  createRazorpayOrder,
  getRazorpayKeyId,
  verifyOrderAccessToken,
} from "@/lib/payment/razorpay";
import { getCustomerSession } from "@/lib/auth/session";
import { assertSameOrigin } from "@/lib/security/origin";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { requestMeta } from "@/lib/security/request-meta";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { AppError, ForbiddenError, NotFoundError } from "@/lib/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createOrderSchema = z.object({
  orderId: z.string().trim().min(1),
  orderAccessToken: z.string().trim().min(16).optional(),
});

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);

    const meta = requestMeta(request);
    await consumeRateLimit({
      key: `rzp:order:create:${meta.rateLimitKey}`,
      limit: 15,
      windowSeconds: 60,
    });

    const body = await readJson(request);
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) return handleApiError(parsed.error);

    const order = await prisma.order.findUnique({
      where: { id: parsed.data.orderId },
      include: { user: true, payments: true },
    });

    if (!order) throw new NotFoundError("Order not found.");

    if (order.status !== "PENDING_PAYMENT") {
      throw new AppError(
        400,
        "ORDER_NOT_PAYABLE",
        `Order ${order.number} is already in ${order.status} status and cannot be re-initiated.`,
      );
    }

    if (order.reservedUntil && order.reservedUntil.getTime() <= Date.now()) {
      throw new AppError(
        409,
        "ORDER_EXPIRED",
        "Your payment window has expired. Please place the order again to reserve stock.",
      );
    }

    const session = await getCustomerSession();
    const hasValidAccessToken = verifyOrderAccessToken(
      order.id,
      order.number,
      parsed.data.orderAccessToken,
    );

    if (session?.user) {
      const isOwner = order.userId === session.user.id;
      if (!isOwner && !hasValidAccessToken) {
        throw new ForbiddenError("You do not have permission to access or pay for this order.");
      }
    } else if (!hasValidAccessToken) {
      throw new ForbiddenError("Order authorization token is required to initiate payment.");
    }

    const rzpOrder = await createRazorpayOrder({
      amountPaise: order.totalPaise,
      currency: "INR",
      receipt: order.number,
      notes: {
        orderId: order.id,
        orderNumber: order.number,
        phone: order.phone,
      },
    });

    const placeholderPayment = order.payments.find(
      (p) => p.status === "CREATED" && p.providerOrderId.startsWith("pending_"),
    );
    const claimedPlaceholder = placeholderPayment
      ? await prisma.payment.updateMany({
          where: {
            id: placeholderPayment.id,
            providerOrderId: { startsWith: "pending_" },
          },
          data: { providerOrderId: rzpOrder.id },
        })
      : { count: 0 };

    if (claimedPlaceholder.count === 0) {
      await prisma.payment.create({
        data: {
          orderId: order.id,
          provider: "RAZORPAY",
          providerOrderId: rzpOrder.id,
          amountPaise: order.totalPaise,
          currency: "INR",
          status: "CREATED",
        },
      });
    }

    const shippingName =
      typeof order.shippingAddress === "object" &&
      order.shippingAddress !== null &&
      "name" in order.shippingAddress
        ? String((order.shippingAddress as { name?: unknown }).name ?? "")
        : "";

    return apiSuccess({
      keyId: getRazorpayKeyId(),
      razorpayOrderId: rzpOrder.id,
      amount: rzpOrder.amount,
      currency: rzpOrder.currency,
      orderNumber: order.number,
      paused: env.PAUSE_RAZORPAY,
      simulated: rzpOrder.id.startsWith("order_rzp_"),
      ...(session?.user
        ? {
            customerName: shippingName || order.user.name,
            customerEmail: order.email,
            customerPhone: order.phone,
          }
        : {}),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
