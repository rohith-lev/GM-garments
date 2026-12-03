import "server-only";

import { appUrl } from "@/lib/env";
import { ForbiddenError } from "@/lib/utils/errors";

export function assertSameOrigin(request: Request): void {
  if (request.method === "GET" || request.method === "HEAD") return;

  const origin = request.headers.get("origin");
  if (!origin) {
    // Some mobile browsers omit origin header on same-site form/fetch
    return;
  }

  let originUrl: URL;
  try {
    originUrl = new URL(origin);
  } catch {
    throw new ForbiddenError("Malformed request origin.");
  }

  // Always allow localhost and loopback in development
  const originHostname = originUrl.hostname.toLowerCase();
  const isDevOrTunnel =
    process.env.NODE_ENV !== "production" ||
    originHostname === "localhost" ||
    originHostname === "127.0.0.1" ||
    originHostname.endsWith(".ngrok-free.app") ||
    originHostname.endsWith(".ngrok.io") ||
    originHostname.endsWith(".ngrok.app") ||
    originHostname.endsWith(".local") ||
    originHostname.startsWith("192.168.") ||
    originHostname.startsWith("10.") ||
    originHostname.startsWith("172.");

  if (isDevOrTunnel) {
    return;
  }

  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site") {
    throw new ForbiddenError("Cross-site requests are not allowed.");
  }

  const requestOrigin = new URL(request.url).origin;
  const allowedOrigins = new Set([appUrl.origin, requestOrigin]);

  const xForwardedHost = request.headers.get("x-forwarded-host");
  const xForwardedProto = request.headers.get("x-forwarded-proto") || "https";
  if (xForwardedHost) {
    allowedOrigins.add(`${xForwardedProto}://${xForwardedHost}`);
  }

  const host = request.headers.get("host");
  if (host) {
    allowedOrigins.add(`http://${host}`);
    allowedOrigins.add(`https://${host}`);
  }

  if (!allowedOrigins.has(origin)) {
    throw new ForbiddenError("Request origin is not allowed.");
  }
}
