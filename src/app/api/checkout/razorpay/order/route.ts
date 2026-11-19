import type { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { createRazorpayOrder, RAZORPAY_KEY_ID } from "@/lib/payment/razorpay";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { NotFoundError } from "@/lib/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createOrderSchema = z.object({
  orderId: z.string().trim().min(1),
});

export async function POST(request: NextRequest) {
  try {
    const body = await readJson(request);
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) return handleApiError(parsed.error);

    const order = await prisma.order.findUnique({
      where: { id: parsed.data.orderId },
      include: { user: true },
    });

    if (!order) throw new NotFoundError("Order not found.");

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
      customerName: order.shippingAddress ? (order.shippingAddress as any).name : order.user.name,
      customerEmail: order.email,
      customerPhone: order.phone,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
