import type { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { normalizeIndianPhone } from "@/lib/auth/identifier";
import { requirePosActor } from "@/lib/pos/auth";
import { handlePosOptions, withPosCors } from "@/lib/pos/cors";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { AppError } from "@/lib/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const upsertCustomerSchema = z.object({
  phone: z.string().trim().min(10, "Enter a valid 10-digit mobile number.").max(20),
  name: z.string().trim().min(2, "Enter customer name.").max(120).optional(),
  email: z.string().trim().email("Enter a valid email.").optional().or(z.literal("")),
});

export function OPTIONS(request: NextRequest) {
  return handlePosOptions(request);
}

export async function GET(request: NextRequest) {
  try {
    const actor = await requirePosActor(request, "pos.bill");
    await consumeRateLimit({
      key: `pos:customer:lookup:${actor.id}`,
      limit: 120,
      windowSeconds: 60,
    });

    const rawPhone = request.nextUrl.searchParams.get("phone")?.trim() || "";
    if (!rawPhone) {
      throw new AppError(400, "MISSING_PHONE", "Phone number query parameter is required.");
    }

    const { identifier: normalizedPhone } = normalizeIndianPhone(rawPhone);
    const customer = await prisma.user.findUnique({
      where: { phone: normalizedPhone },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        role: true,
        isActive: true,
        orders: {
          where: { status: { not: "PENDING_PAYMENT" } },
          orderBy: { createdAt: "desc" },
          take: 5,
          select: {
            id: true,
            number: true,
            channel: true,
            status: true,
            totalPaise: true,
            createdAt: true,
          },
        },
        _count: { select: { orders: true } },
      },
    });

    if (!customer) {
      return withPosCors(request, apiSuccess({ found: false, phone: normalizedPhone, customer: null }));
    }

    if (!customer.isActive || customer.role !== "CUSTOMER") {
      throw new AppError(403, "CUSTOMER_INELIGIBLE", "This phone number cannot be used for customer billing.");
    }

    return withPosCors(
      request,
      apiSuccess({
        found: true,
        phone: normalizedPhone,
        customer: {
          id: customer.id,
          name: customer.name,
          phone: customer.phone,
          email: customer.email,
          orderCount: customer._count.orders,
          recentOrders: customer.orders.map((o) => ({
            ...o,
            createdAt: o.createdAt.toISOString(),
          })),
        },
      }),
    );
  } catch (error) {
    return withPosCors(request, handleApiError(error));
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requirePosActor(request, "pos.bill");
    await consumeRateLimit({
      key: `pos:customer:upsert:${actor.id}`,
      limit: 60,
      windowSeconds: 60,
    });

    const body = await readJson(request);
    const parsed = upsertCustomerSchema.safeParse(body);
    if (!parsed.success) {
      return withPosCors(request, handleApiError(parsed.error));
    }

    const { identifier: normalizedPhone } = normalizeIndianPhone(parsed.data.phone);
    const cleanEmail = parsed.data.email?.trim().toLowerCase() || null;

    let customer = await prisma.user.findUnique({
      where: { phone: normalizedPhone },
      select: { id: true, name: true, phone: true, email: true, role: true, isActive: true },
    });

    if (customer) {
      if (!customer.isActive || customer.role !== "CUSTOMER") {
        throw new AppError(403, "CUSTOMER_INELIGIBLE", "This phone number cannot be used for customer billing.");
      }
      if ((parsed.data.name && !customer.name) || (cleanEmail && !customer.email)) {
        const emailTaken = cleanEmail
          ? await prisma.user.findUnique({ where: { email: cleanEmail }, select: { id: true } })
          : null;
        customer = await prisma.user.update({
          where: { id: customer.id },
          data: {
            ...(parsed.data.name && !customer.name ? { name: parsed.data.name } : {}),
            ...(cleanEmail && !customer.email && !emailTaken ? { email: cleanEmail } : {}),
          },
          select: { id: true, name: true, phone: true, email: true, role: true, isActive: true },
        });
      }
    } else {
      const emailTaken = cleanEmail
        ? await prisma.user.findUnique({ where: { email: cleanEmail }, select: { id: true } })
        : null;
      customer = await prisma.user.create({
        data: {
          phone: normalizedPhone,
          name: parsed.data.name || "Store Customer",
          ...(cleanEmail && !emailTaken ? { email: cleanEmail } : {}),
          role: "CUSTOMER",
          isActive: true,
        },
        select: { id: true, name: true, phone: true, email: true, role: true, isActive: true },
      });
    }

    return withPosCors(
      request,
      apiSuccess({
        customer: {
          id: customer.id,
          name: customer.name,
          phone: customer.phone,
          email: customer.email,
        },
      }),
    );
  } catch (error) {
    return withPosCors(request, handleApiError(error));
  }
}
