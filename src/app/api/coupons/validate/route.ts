import type { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCustomerSession } from "@/lib/auth/session";
import { assertSameOrigin } from "@/lib/security/origin";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { requestMeta } from "@/lib/security/request-meta";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { AppError } from "@/lib/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const validateCouponSchema = z.object({
  code: z.string().trim().min(1, "Coupon code is required"),
  subtotalPaise: z.coerce.number().int().min(0),
});

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);

    const meta = requestMeta(request);
    await consumeRateLimit({
      key: `coupon:validate:${meta.rateLimitKey}`,
      limit: 15,
      windowSeconds: 60,
    });

    const body = await readJson(request);
    const parsed = validateCouponSchema.safeParse(body);
    if (!parsed.success) return handleApiError(parsed.error);

    const { code, subtotalPaise } = parsed.data;
    const normalizedCode = code.toUpperCase();
    const now = new Date();

    const coupon = await prisma.coupon.findFirst({
      where: {
        code: normalizedCode,
        isActive: true,
        startsAt: { lte: now },
        OR: [{ endsAt: null }, { endsAt: { gte: now } }],
      },
    });

    if (!coupon) {
      throw new AppError(404, "COUPON_NOT_FOUND", `Coupon "${code}" is invalid or expired.`);
    }

    if (coupon.maxUses != null && coupon.usedCount >= coupon.maxUses) {
      throw new AppError(400, "COUPON_EXHAUSTED", `Coupon "${coupon.code}" has reached its maximum usage limit.`);
    }

    const session = await getCustomerSession();
    if (coupon.maxUsesPerUser != null && session?.user) {
      const userRedemptions = await prisma.order.count({
        where: {
          userId: session.user.id,
          couponCode: coupon.code,
          status: { notIn: ["CANCELLED", "PAYMENT_FAILED", "EXPIRED", "PENDING_PAYMENT"] },
        },
      });
      if (userRedemptions >= coupon.maxUsesPerUser) {
        throw new AppError(
          400,
          "COUPON_USER_LIMIT",
          `You have already used coupon "${coupon.code}" the maximum allowed times.`,
        );
      }
    }

    if (coupon.minCartPaise && subtotalPaise < coupon.minCartPaise) {
      const minCartRupees = Math.round(coupon.minCartPaise / 100);
      throw new AppError(
        400,
        "MIN_CART_NOT_MET",
        `Coupon "${coupon.code}" requires a minimum order of ₹${minCartRupees}.`,
      );
    }

    let discountPaise = 0;
    if (coupon.discountType === "PERCENT" && coupon.valuePercent) {
      discountPaise = Math.round((subtotalPaise * coupon.valuePercent) / 100);
    } else if (coupon.discountType === "FLAT" && coupon.valuePaise) {
      discountPaise = coupon.valuePaise;
    }

    if (coupon.maxDiscountPaise && discountPaise > coupon.maxDiscountPaise) {
      discountPaise = coupon.maxDiscountPaise;
    }

    discountPaise = Math.min(subtotalPaise, Math.max(0, discountPaise));

    return apiSuccess({
      valid: true,
      code: coupon.code,
      discountPaise,
      description:
        coupon.description ||
        (coupon.discountType === "PERCENT" ? `${coupon.valuePercent}% off` : `₹${Math.round((coupon.valuePaise || 0) / 100)} off`),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
