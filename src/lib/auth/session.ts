import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import type { Role, SessionKind, User } from "@prisma/client";

import { prisma } from "@/lib/db";
import { isProduction } from "@/lib/env";
import { createOpaqueToken, sha256 } from "@/lib/utils/crypto";
import { ForbiddenError, UnauthorizedError } from "@/lib/utils/errors";
import { hasPermission, type Permission } from "@/lib/auth/permissions";

const SESSION_COOKIE = "gm_session";
const ADMIN_SESSION_COOKIE = "gm_admin_session";

const CUSTOMER_SESSION_SECONDS = 60 * 60 * 24 * 30;
const ADMIN_SESSION_SECONDS = 60 * 60 * 12;

export type AuthenticatedSession = {
  sessionId: string;
  user: User;
};

function cookieName(kind: SessionKind): string {
  return kind === "ADMIN" ? ADMIN_SESSION_COOKIE : SESSION_COOKIE;
}

function sessionSeconds(kind: SessionKind): number {
  return kind === "ADMIN" ? ADMIN_SESSION_SECONDS : CUSTOMER_SESSION_SECONDS;
}

export async function createSession(
  userId: string,
  kind: SessionKind,
  meta?: { ipHash?: string | null; userAgent?: string | null },
): Promise<void> {
  const token = createOpaqueToken();
  const tokenHash = sha256(token);
  const expiresAt = new Date(Date.now() + sessionSeconds(kind) * 1000);

  await prisma.session.create({
    data: {
      tokenHash,
      kind,
      userId,
      expiresAt,
      ipHash: meta?.ipHash ?? null,
      userAgent: meta?.userAgent?.slice(0, 500) ?? null,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(cookieName(kind), token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
    priority: kind === "ADMIN" ? "high" : "medium",
  });
}

async function readSession(kind: SessionKind): Promise<AuthenticatedSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(cookieName(kind))?.value;
  if (!token) return null;

  const session = await prisma.session.findFirst({
    where: {
      tokenHash: sha256(token),
      kind,
      expiresAt: { gt: new Date() },
      user: { isActive: true },
    },
    include: { user: true },
  });

  if (!session) return null;
  return { sessionId: session.id, user: session.user };
}

export const getCustomerSession = cache(() => readSession("CUSTOMER"));
export const getAdminSession = cache(() => readSession("ADMIN"));

export async function requireCustomer(): Promise<AuthenticatedSession> {
  const session = await getCustomerSession();
  if (!session) throw new UnauthorizedError();
  return session;
}

export async function requireAdmin(
  permission?: Permission,
): Promise<AuthenticatedSession> {
  const session = await getAdminSession();
  if (!session || session.user.role === "CUSTOMER") {
    throw new UnauthorizedError("Admin access required.");
  }
  if (permission && !hasPermission(session.user.role, permission)) {
    throw new ForbiddenError("You do not have permission for this action.");
  }
  return session;
}

export async function destroySession(kind: SessionKind): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(cookieName(kind))?.value;

  if (token) {
    await prisma.session.deleteMany({ where: { tokenHash: sha256(token), kind } });
  }

  cookieStore.delete(cookieName(kind));
}

export async function destroyAllSessionsForUser(userId: string): Promise<void> {
  await prisma.session.deleteMany({ where: { userId } });
}

export function adminHasPermission(role: Role, permission: Permission): boolean {
  return hasPermission(role, permission);
}
