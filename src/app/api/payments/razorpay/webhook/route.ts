import type { NextRequest } from "next/server";
import { Prisma, WebhookStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { completeOrderPayment, failOrderPayment } from "@/lib/orders/payment-service";
import { verifyRazorpayWebhookSignature } from "@/lib/payment/razorpay";
import { apiSuccess, handleApiError } from "@/lib/utils/api";
import { AppError } from "@/lib/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RazorpayWebhookPayload = {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        amount?: number;
        currency?: string;
        status?: string;
        method?: string;
        error_description?: string;
      };
    };
    order?: {
      entity?: {
        id?: string;
        amount?: number;
        receipt?: string;
      };
    };
  };
};

export async function POST(request: NextRequest) {
  let webhookRecordId: string | null = null;

  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature");

    if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
      throw new AppError(401, "INVALID_WEBHOOK_SIGNATURE", "Invalid Razorpay webhook signature.");
    }

    const payload = JSON.parse(rawBody) as RazorpayWebhookPayload;
    const eventType = payload.event || "unknown";
    const eventId =
      request.headers.get("x-razorpay-event-id") ||
      `${eventType}:${payload.payload?.payment?.entity?.id || payload.payload?.order?.entity?.id || Date.now()}`;

    const existing = await prisma.webhookEvent.findUnique({
      where: {
        provider_eventId: {
          provider: "RAZORPAY",
          eventId,
        },
      },
    });

    if (existing?.status === "PROCESSED") {
      return apiSuccess({ received: true, duplicate: true });
    }

    let webhookRecord;
    try {
      webhookRecord = existing
        ? await prisma.webhookEvent.update({
            where: { id: existing.id },
            data: { attempts: { increment: 1 }, status: "RECEIVED", error: null },
          })
        : await prisma.webhookEvent.create({
            data: {
              provider: "RAZORPAY",
              eventId,
              eventType,
              payload: payload as unknown as Prisma.InputJsonValue,
              status: "RECEIVED",
            },
          });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        return apiSuccess({ received: true, duplicate: true });
      }
      throw err;
    }
    webhookRecordId = webhookRecord.id;

    const paymentEntity = payload.payload?.payment?.entity;
    const orderEntity = payload.payload?.order?.entity;
    const razorpayOrderId = paymentEntity?.order_id || orderEntity?.id;
    const razorpayPaymentId = paymentEntity?.id;
    let finalWebhookStatus: WebhookStatus = WebhookStatus.PROCESSED;

    if (
      (eventType === "payment.captured" || eventType === "order.paid") &&
      razorpayOrderId &&
      razorpayPaymentId
    ) {
      const paymentRow = await prisma.payment.findFirst({
        where: { providerOrderId: razorpayOrderId },
        include: { order: { select: { id: true, totalPaise: true } } },
      });

      if (!paymentRow) {
        finalWebhookStatus = WebhookStatus.IGNORED;
      } else {
        if (paymentEntity?.currency && paymentEntity.currency !== "INR") {
          throw new AppError(400, "PAYMENT_CURRENCY_MISMATCH", "Webhook payment currency mismatch.");
        }

        const reportedAmount =
          typeof paymentEntity?.amount === "number" ? paymentEntity.amount : orderEntity?.amount;
        if (typeof reportedAmount === "number" && reportedAmount !== paymentRow.order.totalPaise) {
          throw new AppError(400, "PAYMENT_AMOUNT_MISMATCH", "Webhook payment amount mismatch.");
        }

        await completeOrderPayment({
          orderId: paymentRow.order.id,
          razorpayOrderId,
          razorpayPaymentId,
          signatureVerified: true,
          method: paymentEntity?.method,
          source: "razorpay_webhook",
        });
      }
    } else if (eventType === "payment.failed" && razorpayOrderId) {
      const result = await failOrderPayment({
        razorpayOrderId,
        razorpayPaymentId,
        reason: paymentEntity?.error_description,
      });
      if (!result.updated) {
        finalWebhookStatus = WebhookStatus.IGNORED;
      }
    } else {
      finalWebhookStatus = WebhookStatus.IGNORED;
    }

    await prisma.webhookEvent.update({
      where: { id: webhookRecord.id },
      data: {
        status: finalWebhookStatus,
        processedAt: new Date(),
      },
    });

    return apiSuccess({ received: true });
  } catch (error) {
    if (webhookRecordId) {
      await prisma.webhookEvent
        .update({
          where: { id: webhookRecordId },
          data: {
            status: "FAILED",
            error: error instanceof Error ? error.message.slice(0, 500) : "Unknown webhook error",
          },
        })
        .catch(() => {});
    }
    return handleApiError(error);
  }
}
