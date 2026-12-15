import "server-only";

import type { NextRequest } from "next/server";
import { appUrl, env, isProduction } from "@/lib/env";

function getAllowedPosOrigins(): Set<string> {
  const allowed = new Set<string>([appUrl.origin]);
  const raw = env.POS_ORIGIN?.trim();
  if (raw) {
    for (const part of raw.split(",")) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      try {
        allowed.add(new URL(trimmed).origin);
      } catch {
        // Ignore malformed entries
      }
    }
  }
  return allowed;
}

export function isAllowedPosOrigin(origin: string | null): boolean {
  if (!origin) return false;
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }

  if (getAllowedPosOrigins().has(parsed.origin)) {
    return true;
  }

  if (!isProduction) {
    const host = parsed.hostname.toLowerCase();
    return host === "localhost" || host === "127.0.0.1";
  }

  return false;
}

export function posCorsHeaders(request: NextRequest | Request): Record<string, string> {
  const origin = request.headers.get("origin");
  if (!origin || !isAllowedPosOrigin(origin)) {
    return { Vary: "Origin" };
  }

  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Idempotency-Key",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export function handlePosOptions(request: NextRequest | Request): Response {
  return new Response(null, {
    status: 204,
    headers: posCorsHeaders(request),
  });
}

export function withPosCors(request: NextRequest | Request, response: Response): Response {
  const headers = posCorsHeaders(request);
  for (const [key, value] of Object.entries(headers)) {
    response.headers.set(key, value);
  }
  return response;
}
