import "server-only";

import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";

import { getRequestIp } from "@/lib/security/rate-limit";
import { hashIp } from "@/lib/utils/crypto";

export type RequestMeta = {
  ip: string | null;
  ipHash: string | null;
  userAgent: string | null;
  rateLimitKey: string;
};

export function requestMeta(request: NextRequest | Request): RequestMeta {
  const ip = getRequestIp(request);
  const ipHash = hashIp(ip);
  const userAgent = request.headers.get("user-agent");
  const rateLimitKey =
    ipHash ??
    `ua:${createHash("sha256")
      .update(userAgent || "unknown")
      .digest("hex")
      .slice(0, 16)}`;

  return {
    ip,
    ipHash,
    userAgent,
    rateLimitKey,
  };
}
