import type { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { writeAuditLog } from "@/lib/admin/audit";
import { hashPassword } from "@/lib/auth/password";
import { assertSameOrigin } from "@/lib/security/origin";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const pinSchema = z.object({
  pin: z
    .string()
    .trim()
    .regex(/^\d{4,8}$/, "PIN must be 4 to 8 digits.")
    .nullable(),
});

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "pos.discount.override");

    const body = await readJson(request);
    const parsed = pinSchema.safeParse(body);
    if (!parsed.success) return handleApiError(parsed.error);

    const overridePinHash = parsed.data.pin ? await hashPassword(parsed.data.pin) : null;
    await prisma.user.update({
      where: { id: actor.id },
      data: { overridePinHash },
    });

    await writeAuditLog({
      actorId: actor.id,
      action: "pos.override_pin.updated",
      entityType: "User",
      entityId: actor.id,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    return apiSuccess({ configured: Boolean(overridePinHash) });
  } catch (error) {
    return handleApiError(error);
  }
}
