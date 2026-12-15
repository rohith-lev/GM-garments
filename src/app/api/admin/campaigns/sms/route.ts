import type { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { writeAuditLog } from "@/lib/admin/audit";
import { env } from "@/lib/env";
import { assertSameOrigin } from "@/lib/security/origin";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { AppError } from "@/lib/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const sendCampaignSchema = z.object({
  title: z.string().trim().min(2, "Campaign title is required").max(120),
  message: z.string().trim().min(5, "SMS message must be at least 5 characters").max(900),
  audienceType: z.enum(["all", "repeat", "ordered", "selected"]),
  minOrders: z.coerce.number().int().min(1).max(50).default(2),
  customerIds: z.array(z.string().trim().min(1)).max(500).default([]),
});

export async function GET(request: NextRequest) {
  try {
    await requireAdminActor(request, "customers.view");

    const logs = await prisma.notification.findMany({
      where: { channel: "SMS", type: "SMS_CAMPAIGN" },
      orderBy: { createdAt: "desc" },
      take: 150,
      select: {
        id: true,
        userId: true,
        to: true,
        subject: true,
        payload: true,
        status: true,
        error: true,
        sentAt: true,
        createdAt: true,
        user: { select: { name: true } },
      },
    });

    return apiSuccess({
      isPaused: env.PAUSE_OTP_SMS,
      hasFast2SmsKey: Boolean(env.FAST2SMS_API_KEY),
      logs: logs.map((l) => ({
        id: l.id,
        customerName: l.user?.name || "Customer",
        to: l.to,
        title: l.subject || "SMS Campaign",
        message: (l.payload as any)?.message || "",
        audienceType: (l.payload as any)?.audienceType || "all",
        status: l.status,
        error: l.error,
        sentAt: l.sentAt?.toISOString() ?? null,
        createdAt: l.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "offers.manage");
    const body = await readJson(request);
    const parsed = sendCampaignSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    const { title, message, audienceType, minOrders, customerIds } = parsed.data;

    if (audienceType === "selected" && customerIds.length === 0) {
      throw new AppError(422, "NO_RECIPIENTS", "Select at least one customer for a selective campaign.");
    }

    const candidates = await prisma.user.findMany({
      where: {
        role: "CUSTOMER",
        isActive: true,
        phone: { not: null },
        ...(audienceType === "selected" ? { id: { in: customerIds } } : {}),
      },
      select: {
        id: true,
        name: true,
        phone: true,
        _count: {
          select: {
            orders: {
              where: { status: { notIn: ["CANCELLED", "PENDING_PAYMENT"] } },
            },
          },
        },
      },
    });

    const filtered = candidates.filter((c) => {
      if (!c.phone) return false;
      const clean = c.phone.replace(/\D/g, "").slice(-10);
      if (clean.length !== 10) return false;
      if (audienceType === "repeat") return c._count.orders >= minOrders;
      if (audienceType === "ordered") return c._count.orders >= 1;
      return true;
    });

    // Deduplicate by 10-digit phone number
    const seenPhones = new Set<string>();
    const recipients = filtered.filter((c) => {
      const clean = c.phone!.replace(/\D/g, "").slice(-10);
      if (seenPhones.has(clean)) return false;
      seenPhones.add(clean);
      return true;
    });

    if (recipients.length === 0) {
      throw new AppError(422, "NO_RECIPIENTS", "No eligible customers with valid 10-digit phone numbers matched this audience.");
    }

    let sentCount = 0;
    let failedCount = 0;
    let gatewayError: string | null = null;
    let providerRequestId: string | null = null;
    const isSimulated = env.PAUSE_OTP_SMS || !env.FAST2SMS_API_KEY;

    const hasPersonalization = message.includes("{name}");
    const recipientResults = new Map<
      string,
      { status: "SENT" | "FAILED"; requestId: string | null; error: string | null; text: string }
    >();

    const formatRecipientMessage = (recipientName: string | null) => {
      if (!hasPersonalization) return message;
      const firstName = recipientName?.trim().split(/\s+/)[0] || "there";
      return message.replaceAll("{name}", firstName);
    };

    if (!isSimulated) {
      if (hasPersonalization) {
        // Send personalized SMS per recipient
        for (const r of recipients) {
          const personalizedMsg = formatRecipientMessage(r.name);
          const cleanPhone = r.phone!.replace(/\D/g, "").slice(-10);
          try {
            const response = await fetch("https://www.fast2sms.com/dev/bulkV2", {
              method: "POST",
              headers: {
                Authorization: env.FAST2SMS_API_KEY!,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                route: "q",
                message: personalizedMsg,
                numbers: cleanPhone,
              }),
              cache: "no-store",
              signal: AbortSignal.timeout(10_000),
            });
            const data = await response.json();
            if (data.return) {
              const reqId = data.request_id || null;
              providerRequestId = reqId || providerRequestId;
              sentCount += 1;
              recipientResults.set(r.id, {
                status: "SENT",
                requestId: reqId,
                error: null,
                text: personalizedMsg,
              });
            } else {
              const rawMsg = Array.isArray(data.message) ? data.message.join(", ") : String(data.message || "Fast2SMS error");
              gatewayError = rawMsg;
              failedCount += 1;
              recipientResults.set(r.id, {
                status: "FAILED",
                requestId: null,
                error: rawMsg,
                text: personalizedMsg,
              });
            }
          } catch (err: any) {
            const errMsg = err.message || "Failed to reach Fast2SMS gateway";
            gatewayError = errMsg;
            failedCount += 1;
            recipientResults.set(r.id, {
              status: "FAILED",
              requestId: null,
              error: errMsg,
              text: personalizedMsg,
            });
          }
        }
      } else {
        // Fast2SMS supports comma-separated 10-digit numbers per request (batch in 100s)
        for (let i = 0; i < recipients.length; i += 100) {
          const batch = recipients.slice(i, i + 100);
          const numbers = batch.map((r) => r.phone!.replace(/\D/g, "").slice(-10)).join(",");
          try {
            const response = await fetch("https://www.fast2sms.com/dev/bulkV2", {
              method: "POST",
              headers: {
                Authorization: env.FAST2SMS_API_KEY!,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                route: "q",
                message,
                numbers,
              }),
              cache: "no-store",
              signal: AbortSignal.timeout(10_000),
            });
            const data = await response.json();
            if (data.return) {
              const reqId = data.request_id || null;
              providerRequestId = reqId;
              sentCount += batch.length;
              for (const r of batch) {
                recipientResults.set(r.id, {
                  status: "SENT",
                  requestId: reqId,
                  error: null,
                  text: message,
                });
              }
            } else {
              const rawMsg = Array.isArray(data.message) ? data.message.join(", ") : String(data.message || "Fast2SMS error");
              gatewayError = rawMsg;
              failedCount += batch.length;
              for (const r of batch) {
                recipientResults.set(r.id, {
                  status: "FAILED",
                  requestId: null,
                  error: rawMsg,
                  text: message,
                });
              }
            }
          } catch (err: any) {
            const errMsg = err.message || "Failed to reach Fast2SMS gateway";
            gatewayError = errMsg;
            failedCount += batch.length;
            for (const r of batch) {
              recipientResults.set(r.id, {
                status: "FAILED",
                requestId: null,
                error: errMsg,
                text: message,
              });
            }
          }
        }
      }
    } else {
      sentCount = recipients.length;
      providerRequestId = `sim_camp_${Date.now()}`;
      for (const r of recipients) {
        recipientResults.set(r.id, {
          status: "SENT",
          requestId: providerRequestId,
          error: null,
          text: formatRecipientMessage(r.name),
        });
      }
    }

    const now = new Date();

    await prisma.notification.createMany({
      data: recipients.map((r) => {
        const res = recipientResults.get(r.id);
        const rowStatus = res?.status ?? (failedCount > 0 && sentCount === 0 ? "FAILED" : "SENT");
        return {
          userId: r.id,
          channel: "SMS",
          type: "SMS_CAMPAIGN",
          to: r.phone!,
          subject: title,
          payload: {
            message: res?.text ?? formatRecipientMessage(r.name),
            audienceType,
            minOrders: audienceType === "repeat" ? minOrders : undefined,
            simulated: isSimulated,
          },
          status: rowStatus,
          providerMessageId: res?.requestId ?? providerRequestId,
          error: rowStatus === "FAILED" ? (res?.error ?? gatewayError) : null,
          sentAt: rowStatus === "SENT" ? now : null,
        };
      }),
    });

    await writeAuditLog({
      actorId: actor.id,
      action: "campaign.sms.dispatched",
      entityType: "Notification",
      after: {
        title,
        audienceType,
        recipientCount: recipients.length,
        sentCount,
        failedCount,
        simulated: isSimulated,
      },
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    return apiSuccess({
      recipientCount: recipients.length,
      sentCount,
      failedCount,
      simulated: isSimulated,
      gatewayError,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

