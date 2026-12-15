import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Role, SessionKind, User } from "@prisma/client";

import { prisma } from "@/lib/db";
import { isProduction } from "@/lib/env";
import { createOpaqueToken, sha256 } from "@/lib/utils/crypto";
import { ForbiddenError, UnauthorizedError } from "@/lib/utils/errors";
import { hasPermission, type Permission } from "@/lib/auth/permissions";

const SESSION_COOKIE = "gm_session";
const ADMIN_SESSION_COOKIE = "gm_admin_session";

// Permanent customer session: 400 days (maximum standard browser cookie duration)
// Refreshes rolling on every visit so returning customers stay logged in indefinitely without SMS draining!
const CUSTOMER_SESSION_SECONDS = 60 * 60 * 24 * 400; // 400 days (~1.1 years)
const ADMIN_SESSION_SECONDS = 60 * 60 * 24 * 14; // 14 days for admin/staff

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
  const duration = sessionSeconds(kind);
  const expiresAt = new Date(Date.now() + duration * 1000);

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
    maxAge: duration,
    priority: kind === "ADMIN" ? "high" : "medium",
  });
}

export async function touchCustomerSession(sessionId: string): Promise<void> {
  const newExpiresAt = new Date(Date.now() + CUSTOMER_SESSION_SECONDS * 1000);
  await prisma.session.update({
    where: { id: sessionId },
    data: { expiresAt: newExpiresAt },
  });

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    cookieStore.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: isProduction,
      sameSite: "lax",
      path: "/",
      expires: newExpiresAt,
      maxAge: CUSTOMER_SESSION_SECONDS,
      priority: "medium",
    });
  }
}

async function readSession(kind: SessionKind): Promise<AuthenticatedSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(cookieName(kind))?.value;
  if (!token) return null;

  const now = new Date();
  const session = await prisma.session.findFirst({
    where: {
      tokenHash: sha256(token),
      kind,
      expiresAt: { gt: now },
      user: { isActive: true },
    },
    include: { user: true },
  });

  if (!session) return null;

  // Rolling extension in DB so customer sessions never lapse for active users
  if (kind === "CUSTOMER") {
    const daysRemaining = (session.expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
    if (daysRemaining < 365) {
      prisma.session
        .update({
          where: { id: session.id },
          data: { expiresAt: new Date(Date.now() + CUSTOMER_SESSION_SECONDS * 1000) },
        })
        .catch(() => {});
    }
  }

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

export async function requireAdminPage(
  permission?: Permission,
): Promise<AuthenticatedSession> {
  const session = await getAdminSession();
  if (!session || session.user.role === "CUSTOMER") {
    redirect("/admin/login");
  }
  if (permission && !hasPermission(session.user.role, permission)) {
    redirect("/admin");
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
