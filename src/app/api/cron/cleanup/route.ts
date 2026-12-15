import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { releaseExpiredReservations } from "@/lib/orders/payment-service";
import { apiSuccess, handleApiError } from "@/lib/utils/api";
import { safeEqual } from "@/lib/utils/crypto";
import { UnauthorizedError } from "@/lib/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const secret = env.CRON_SECRET?.trim();
    const authHeader = request.headers.get("authorization") || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

    if (!secret || !token || !safeEqual(secret, token)) {
      throw new UnauthorizedError("Invalid cron authorization token.");
    }

    const reservationResult = await releaseExpiredReservations(100);
    const deletedRateLimits = await prisma.rateLimitBucket.deleteMany({
      where: {
        expiresAt: { lte: new Date() },
      },
    });

    return apiSuccess({
      expiredOrders: reservationResult.expiredOrders,
      cleanedRateLimitBuckets: deletedRateLimits.count,
      ranAt: new Date().toISOString(),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
