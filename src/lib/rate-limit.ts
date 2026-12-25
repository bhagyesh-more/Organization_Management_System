interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

/**
 * Lightweight in-memory fixed-window rate limiter for API route protection.
 * For multi-region/serverless production scale, back with Redis / Upstash.
 */
export function checkRateLimit(
  key: string,
  limit: number = 60,
  windowMs: number = 60_000,
  now: number = Date.now()
): { allowed: boolean; remaining: number; resetAt: number } {
  const existing = buckets.get(key);
  if (!existing || now >= existing.resetAt) {
    const resetAt = now + windowMs;
    buckets.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: Math.max(0, limit - 1), resetAt };
  }

  if (existing.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: existing.resetAt };
  }

  existing.count += 1;
  return { allowed: true, remaining: Math.max(0, limit - existing.count), resetAt: existing.resetAt };
}

export function clearRateLimitBuckets() {
  buckets.clear();
}
