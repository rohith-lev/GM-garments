import "server-only";

import { createHmac } from "node:crypto";
import type { NextRequest } from "next/server";
import type { Role } from "@prisma/client";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { hasPermission, type Permission } from "@/lib/auth/permissions";
import { verifyPassword } from "@/lib/auth/password";
import { safeEqual } from "@/lib/utils/crypto";
import { ForbiddenError, UnauthorizedError } from "@/lib/utils/errors";

const POS_TOKEN_TTL_SECONDS = 12 * 60 * 60; // 12-hour counter session

export type PosTokenPayload = {
  sub: string;
  role: Role;
  name: string | null;
  terminalId: string | null;
  terminalCode: string | null;
  sectionId: string | null;
  iat: number;
  exp: number;
};

export type PosActor = {
  id: string;
  name: string | null;
  email: string | null;
  role: Role;
  terminalId: string | null;
  terminalCode: string | null;
  sectionId: string | null;
};

function getPosSecret(): Buffer {
  const custom = env.POS_TOKEN_SECRET?.trim();
  if (custom) {
    return Buffer.from(custom, "utf8");
  }
  return createHmac("sha256", env.AUTH_SECRET).update("gm-pos-token-v1").digest();
}

export function signPosToken(input: {
  userId: string;
  role: Role;
  name: string | null;
  terminalId?: string | null;
  terminalCode?: string | null;
  sectionId?: string | null;
}): { token: string; expiresAt: Date } {
  const nowSec = Math.floor(Date.now() / 1000);
  const expSec = nowSec + POS_TOKEN_TTL_SECONDS;
  const payload: PosTokenPayload = {
    sub: input.userId,
    role: input.role,
    name: input.name,
    terminalId: input.terminalId ?? null,
    terminalCode: input.terminalCode ?? null,
    sectionId: input.sectionId ?? null,
    iat: nowSec,
    exp: expSec,
  };

  const headerB64 = Buffer.from(JSON.stringify({ alg: "HS256", typ: "POS" })).toString("base64url");
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signingInput = `${headerB64}.${payloadB64}`;
  const signature = createHmac("sha256", getPosSecret()).update(signingInput).digest("base64url");

  return {
    token: `${signingInput}.${signature}`,
    expiresAt: new Date(expSec * 1000),
  };
}

export function verifyPosToken(token: string): PosTokenPayload | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  if (!headerB64 || !payloadB64 || !sigB64) return null;

  const signingInput = `${headerB64}.${payloadB64}`;
  const expectedSig = createHmac("sha256", getPosSecret()).update(signingInput).digest("base64url");
  if (!safeEqual(expectedSig, sigB64)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as PosTokenPayload;
    if (!parsed?.sub || !parsed?.exp || parsed.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function requirePosActor(
  request: NextRequest | Request,
  permission: Permission = "pos.bill",
): Promise<PosActor> {
  const authHeader = request.headers.get("authorization") || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match?.[1]) {
    throw new UnauthorizedError("POS authorization token is required.");
  }

  const claims = verifyPosToken(match[1].trim());
  if (!claims) {
    throw new UnauthorizedError("POS session is invalid or expired.");
  }

  const user = await prisma.user.findUnique({
    where: { id: claims.sub },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
    },
  });

  if (!user || !user.isActive || user.role === "CUSTOMER") {
    throw new UnauthorizedError("Employee account is inactive or unauthorized.");
  }

  if (!hasPermission(user.role, permission)) {
    throw new ForbiddenError("You do not have permission to perform this POS action.");
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    terminalId: claims.terminalId,
    terminalCode: claims.terminalCode,
    sectionId: claims.sectionId,
  };
}

/**
 * Verifies a Manager/Owner override PIN for restricted POS actions (e.g., high discounts or returns).
 */
export async function verifyManagerOverridePin(pin: string): Promise<{ id: string; name: string | null } | null> {
  const cleanPin = pin.trim();
  if (!cleanPin) return null;

  const candidates = await prisma.user.findMany({
    where: {
      isActive: true,
      role: { in: ["MANAGER", "OWNER"] },
      overridePinHash: { not: null },
    },
    select: {
      id: true,
      name: true,
      overridePinHash: true,
    },
    take: 25,
  });

  for (const manager of candidates) {
    if (manager.overridePinHash && (await verifyPassword(manager.overridePinHash, cleanPin))) {
      return { id: manager.id, name: manager.name };
    }
  }
  return null;
}
