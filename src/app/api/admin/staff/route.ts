import type { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { writeAuditLog } from "@/lib/admin/audit";
import { normalizeIndianPhone } from "@/lib/auth/identifier";
import { hashPassword } from "@/lib/auth/password";
import { assertSameOrigin } from "@/lib/security/origin";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { AppError } from "@/lib/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createStaffSchema = z.object({
  name: z.string().trim().min(2, "Enter employee full name.").max(100),
  email: z.string().trim().email("Enter a valid email address.").toLowerCase(),
  phone: z.string().trim().min(10).max(20).optional().or(z.literal("")),
  role: z.enum(["STAFF", "MANAGER"]).default("STAFF"),
  password: z.string().min(8, "Password must be at least 8 characters.").max(128),
  overridePin: z
    .string()
    .trim()
    .regex(/^\d{4,8}$/, "PIN must be 4 to 8 digits.")
    .optional()
    .or(z.literal("")),
});

export async function GET(request: NextRequest) {
  try {
    await requireAdminActor(request, "roles.manage");

    const staff = await prisma.user.findMany({
      where: { role: { in: ["STAFF", "MANAGER", "OWNER"] } },
      orderBy: [{ role: "desc" }, { createdAt: "asc" }],
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        overridePinHash: true,
        createdAt: true,
        _count: { select: { billedOrders: true } },
      },
    });

    return apiSuccess({
      staff: staff.map((s) => ({
        id: s.id,
        name: s.name,
        email: s.email,
        phone: s.phone,
        role: s.role,
        isActive: s.isActive,
        hasOverridePin: Boolean(s.overridePinHash),
        billedOrdersCount: s._count.billedOrders,
        createdAt: s.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "roles.manage");

    const body = await readJson(request);
    const parsed = createStaffSchema.safeParse(body);
    if (!parsed.success) return handleApiError(parsed.error);

    const normalizedPhone = parsed.data.phone?.trim()
      ? normalizeIndianPhone(parsed.data.phone.trim()).identifier
      : null;

    const existingEmail = await prisma.user.findUnique({
      where: { email: parsed.data.email },
      select: { id: true },
    });
    if (existingEmail) {
      throw new AppError(409, "CONFLICT", `An account with email "${parsed.data.email}" already exists.`);
    }

    if (normalizedPhone) {
      const existingPhone = await prisma.user.findUnique({
        where: { phone: normalizedPhone },
        select: { id: true },
      });
      if (existingPhone) {
        throw new AppError(409, "CONFLICT", `An account with phone "${normalizedPhone}" already exists.`);
      }
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const overridePinHash =
      parsed.data.role === "MANAGER" && parsed.data.overridePin?.trim()
        ? await hashPassword(parsed.data.overridePin.trim())
        : null;

    const created = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email: parsed.data.email,
        phone: normalizedPhone,
        role: parsed.data.role,
        passwordHash,
        overridePinHash,
        isActive: true,
        emailVerifiedAt: new Date(),
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        overridePinHash: true,
        createdAt: true,
      },
    });

    await writeAuditLog({
      actorId: actor.id,
      action: "staff.created",
      entityType: "User",
      entityId: created.id,
      after: {
        name: created.name,
        email: created.email,
        role: created.role,
      } as Prisma.InputJsonValue,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    return apiSuccess(
      {
        employee: {
          id: created.id,
          name: created.name,
          email: created.email,
          phone: created.phone,
          role: created.role,
          isActive: created.isActive,
          hasOverridePin: Boolean(created.overridePinHash),
          billedOrdersCount: 0,
          createdAt: created.createdAt.toISOString(),
        },
      },
      201,
    );
  } catch (error) {
    return handleApiError(error);
  }
}
