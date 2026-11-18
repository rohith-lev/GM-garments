import "server-only";

import { appUrl } from "@/lib/env";
import { ForbiddenError } from "@/lib/utils/errors";

export function assertSameOrigin(request: Request): void {
  if (request.method === "GET" || request.method === "HEAD") return;

  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site") {
    throw new ForbiddenError("Cross-site requests are not allowed.");
  }

  const origin = request.headers.get("origin");
  if (!origin) {
    throw new ForbiddenError("Missing request origin.");
  }

  const requestOrigin = new URL(request.url).origin;
  const allowedOrigins = new Set([appUrl.origin, requestOrigin]);

  if (!allowedOrigins.has(origin)) {
    throw new ForbiddenError("Request origin is not allowed.");
  }
}
