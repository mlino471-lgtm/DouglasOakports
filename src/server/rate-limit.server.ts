const buckets = new Map<string, number[]>();

function prune(timestamps: number[], windowMs: number, now: number): number[] {
  const cutoff = now - windowMs;
  return timestamps.filter((t) => t > cutoff);
}

/**
 * Checks whether a key is currently within the sliding window limit without consuming an attempt.
 */
export function checkRateLimit(
  key: string,
  maxAttempts: number,
  windowMs: number,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const list = prune(buckets.get(key) ?? [], windowMs, now);
  if (list.length === 0) {
    buckets.delete(key);
    return { allowed: true, retryAfterSec: 0 };
  }
  buckets.set(key, list);

  if (list.length >= maxAttempts) {
    const oldest = list[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    return { allowed: false, retryAfterSec };
  }
  return { allowed: true, retryAfterSec: 0 };
}

/**
 * Records a hit in the sliding window for the given key.
 */
export function recordRateLimitHit(key: string, windowMs: number): void {
  const now = Date.now();
  const list = prune(buckets.get(key) ?? [], windowMs, now);
  list.push(now);
  buckets.set(key, list);

  // Periodic cleanup to keep memory bounded
  if (buckets.size > 2000) {
    for (const [k, ts] of buckets.entries()) {
      const kept = prune(ts, windowMs, now);
      if (kept.length === 0) buckets.delete(k);
      else buckets.set(k, kept);
    }
  }
}

export function clearRateLimit(key: string): void {
  buckets.delete(key);
}
