import type { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { verifyRazorpaySignature } from "@/lib/payment/razorpay";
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

    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundError("Order not found.");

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
          providerPaymentId: razorpayPaymentId,
          status: "CAPTURED",
          signatureVerified: true,
          capturedAt: new Date(),
        },
      });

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
