import "server-only";

import type { Prisma, User } from "@prisma/client";

import { prisma } from "@/lib/db";
import { writeAuditLog } from "@/lib/admin/audit";
import { verifyPassword } from "@/lib/auth/password";
import type { RequestMeta } from "@/lib/security/request-meta";
import { sha256 } from "@/lib/utils/crypto";
import { AppError } from "@/lib/utils/errors";

type AdminLoginInput = {
  email: string;
  password: string;
};

export async function authenticateAdmin(
  { email, password }: AdminLoginInput,
  meta: RequestMeta,
): Promise<User> {
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user || user.role === "CUSTOMER" || !user.passwordHash || !user.isActive) {
    await writeAuditLog({
      action: "admin.login.failed",
      entityType: "User",
      entityId: null,
      after: { emailHash: sha256(email), reason: "unknown_or_ineligible" } as Prisma.InputJsonValue,
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
  }

  const valid = await verifyPassword(user.passwordHash, password);
  if (!valid) {
    await writeAuditLog({
      actorId: user.id,
      action: "admin.login.failed",
      entityType: "User",
      entityId: user.id,
      after: { reason: "wrong_password" } as Prisma.InputJsonValue,
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
  }

  await writeAuditLog({
    actorId: user.id,
    action: "admin.login.succeeded",
    entityType: "User",
    entityId: user.id,
    ipHash: meta.ipHash,
    userAgent: meta.userAgent,
  });

  return user;
}
