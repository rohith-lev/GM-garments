import type { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { createRazorpayOrder, RAZORPAY_KEY_ID } from "@/lib/payment/razorpay";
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
});

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);

    const meta = requestMeta(request);
    if (meta.ip) {
      await consumeRateLimit({
        key: `rzp:order:create:${meta.ipHash ?? meta.ip}`,
        limit: 15,
        windowSeconds: 60,
      });
    }

    const body = await readJson(request);
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) return handleApiError(parsed.error);

    const order = await prisma.order.findUnique({
      where: { id: parsed.data.orderId },
      include: { user: true },
    });

    if (!order) throw new NotFoundError("Order not found.");

    // Guard: Prevent overwriting payments or initiating checkout on orders already processed
    if (order.status !== "PENDING_PAYMENT") {
      throw new AppError(
        400,
        "ORDER_NOT_PAYABLE",
        `Order ${order.number} is already in ${order.status} status and cannot be re-initiated.`,
      );
    }

    // Ownership check: If authenticated, verify user owns this order
    const session = await getCustomerSession();
    if (session?.user) {
      const isOwner =
        order.userId === session.user.id ||
        (session.user.phone && (order.phone === session.user.phone || order.phone === session.user.phone.replace("+91", ""))) ||
        (session.user.email && order.email?.toLowerCase() === session.user.email.toLowerCase());

      if (!isOwner) {
        throw new ForbiddenError("You do not have permission to access or pay for this order.");
      }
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

    // Update payment record with razorpay order ID
    await prisma.payment.updateMany({
      where: { orderId: order.id },
      data: { providerOrderId: rzpOrder.id },
    });

    return apiSuccess({
      keyId: RAZORPAY_KEY_ID,
      razorpayOrderId: rzpOrder.id,
      amount: rzpOrder.amount,
      currency: rzpOrder.currency,
      orderNumber: order.number,
      paused: process.env.PAUSE_RAZORPAY === "true",
      simulated: rzpOrder.id.startsWith("order_rzp_"),
      ...(session?.user
        ? {
            customerName: (order.shippingAddress as any)?.name || order.user.name,
            customerEmail: order.email,
            customerPhone: order.phone,
          }
        : {}),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
