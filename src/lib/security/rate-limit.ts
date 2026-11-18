import "server-only";

import { prisma } from "@/lib/db";
import { RateLimitError } from "@/lib/utils/errors";

type RateLimitInput = {
  key: string;
  limit: number;
  windowSeconds: number;
};

export async function consumeRateLimit({
  key,
  limit,
  windowSeconds,
}: RateLimitInput): Promise<{ remaining: number; resetAt: Date }> {
  const windowMs = windowSeconds * 1000;
  const windowIndex = Math.floor(Date.now() / windowMs);
  const bucketKey = `${key}:${windowIndex}`;
  const windowStart = new Date(windowIndex * windowMs);
  const expiresAt = new Date((windowIndex + 1) * windowMs);

  const bucket = await prisma.rateLimitBucket.upsert({
    where: { key: bucketKey },
    create: { key: bucketKey, windowStart, count: 1, expiresAt },
    update: { count: { increment: 1 } },
  });

  if (bucket.count > limit) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((expiresAt.getTime() - Date.now()) / 1000),
    );
    throw new RateLimitError(retryAfterSeconds);
  }

  return {
    remaining: Math.max(0, limit - bucket.count),
    resetAt: expiresAt,
  };
}

export function getRequestIp(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip");
}
