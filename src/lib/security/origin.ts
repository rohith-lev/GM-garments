import "server-only";

import { appUrl } from "@/lib/env";
import { ForbiddenError } from "@/lib/utils/errors";

export function assertSameOrigin(request: Request): void {
  if (request.method === "GET" || request.method === "HEAD") return;

  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site") {
    throw new ForbiddenError("Cross-site requests are not allowed.");
  }

  const isProd = process.env.NODE_ENV === "production";
  const requestOrigin = new URL(request.url).origin;
  const allowedOrigins = new Set([appUrl.origin, requestOrigin]);

  if (appUrl.hostname.startsWith("www.")) {
    allowedOrigins.add(`${appUrl.protocol}//${appUrl.hostname.slice(4)}${appUrl.port ? `:${appUrl.port}` : ""}`);
  } else if (appUrl.hostname !== "localhost" && appUrl.hostname !== "127.0.0.1") {
    allowedOrigins.add(`${appUrl.protocol}//www.${appUrl.hostname}${appUrl.port ? `:${appUrl.port}` : ""}`);
  }

  if (!isProd) {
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
  }

  const origin = request.headers.get("origin");
  if (!origin) {
    const referer = request.headers.get("referer");
    if (referer) {
      let refererOrigin: string;
      try {
        refererOrigin = new URL(referer).origin;
      } catch {
        throw new ForbiddenError("Malformed request referer.");
      }
      if (!allowedOrigins.has(refererOrigin)) {
        throw new ForbiddenError("Request referer is not allowed.");
      }
      return;
    }

    if (!isProd || fetchSite === "same-origin" || fetchSite === "none") {
      return;
    }
    throw new ForbiddenError("Request origin is required.");
  }

  let originUrl: URL;
  try {
    originUrl = new URL(origin);
  } catch {
    throw new ForbiddenError("Malformed request origin.");
  }

  // Only allow localhost/loopback/LAN origins in non-production environments
  if (!isProd) {
    const originHostname = originUrl.hostname.toLowerCase();
    const isDevOrTunnel =
      originHostname === "localhost" ||
      originHostname === "127.0.0.1" ||
      originHostname.endsWith(".local") ||
      originHostname.startsWith("192.168.") ||
      originHostname.startsWith("10.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(originHostname);

    if (isDevOrTunnel) {
      return;
    }
  }

  if (!allowedOrigins.has(originUrl.origin)) {
    throw new ForbiddenError("Request origin is not allowed.");
  }
}
