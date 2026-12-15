import "server-only";

import { RateLimitError } from "@/lib/utils/errors";

type RateLimitInput = {
  key: string;
  limit: number;
  windowSeconds: number;
};

type MemoryBucket = {
  count: number;
  expiresAtMs: number;
};

const MAX_BUCKETS = 25_000;
const buckets = new Map<string, MemoryBucket>();
let lastSweepMs = 0;

function sweepExpiredBuckets(nowMs: number) {
  if (nowMs - lastSweepMs < 15_000 && buckets.size < MAX_BUCKETS) return;
  lastSweepMs = nowMs;

  for (const [k, v] of buckets.entries()) {
    if (v.expiresAtMs <= nowMs) {
      buckets.delete(k);
    }
  }

  // Hard cap eviction (oldest inserted keys) to guarantee bounded memory under DDoS
  while (buckets.size >= MAX_BUCKETS) {
    const oldestKey = buckets.keys().next().value;
    if (!oldestKey) break;
    buckets.delete(oldestKey);
  }
}

export async function consumeRateLimit({
  key,
  limit,
  windowSeconds,
}: RateLimitInput): Promise<{ remaining: number; resetAt: Date }> {
  const nowMs = Date.now();
  sweepExpiredBuckets(nowMs);

  const windowMs = windowSeconds * 1000;
  const windowIndex = Math.floor(nowMs / windowMs);
  const bucketKey = `${key}:${windowIndex}`;
  const expiresAtMs = (windowIndex + 1) * windowMs;

  const existing = buckets.get(bucketKey);
  const nextCount = existing && existing.expiresAtMs > nowMs ? existing.count + 1 : 1;
  buckets.set(bucketKey, { count: nextCount, expiresAtMs });

  const resetAt = new Date(expiresAtMs);

  if (nextCount > limit) {
    const retryAfterSeconds = Math.max(1, Math.ceil((expiresAtMs - nowMs) / 1000));
    throw new RateLimitError(retryAfterSeconds);
  }

  return {
    remaining: Math.max(0, limit - nextCount),
    resetAt,
  };
}

const IP_REGEX = /^[a-fA-F0-9:.]{3,45}$/;

export function getRequestIp(request: Request): string | null {
  // Behind a single trusted reverse proxy (Caddy), the proxy appends the true
  // client IP to the right of X-Forwarded-For; taking the rightmost entry
  // prevents clients from spoofing arbitrary leftmost X-Forwarded-For headers.
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded.split(",").map((part) => part.trim()).filter(Boolean);
    const rightmost = parts[parts.length - 1];
    if (rightmost && IP_REGEX.test(rightmost)) {
      return rightmost;
    }
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp && IP_REGEX.test(realIp)) {
    return realIp;
  }
  return null;
}
