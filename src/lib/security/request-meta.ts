import "server-only";

import type { NextRequest } from "next/server";

import { getRequestIp } from "@/lib/security/rate-limit";
import { hashIp } from "@/lib/utils/crypto";

export type RequestMeta = {
  ip: string | null;
  ipHash: string | null;
  userAgent: string | null;
};

export function requestMeta(request: NextRequest | Request): RequestMeta {
  const ip = getRequestIp(request);
  return {
    ip,
    ipHash: hashIp(ip),
    userAgent: request.headers.get("user-agent"),
  };
}
