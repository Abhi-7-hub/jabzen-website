const rateBucket = new Map<string, number[]>();
const MAX_BUCKET_KEYS = 500;

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

function pruneExpiredBuckets(windowMs: number, now: number): void {
  const cutoff = now - windowMs;
  for (const [key, timestamps] of rateBucket.entries()) {
    const active = timestamps.filter((ts) => ts > cutoff);
    if (active.length === 0) {
      rateBucket.delete(key);
    } else if (active.length !== timestamps.length) {
      rateBucket.set(key, active);
    }
  }
}

/**
 * Shared sliding-window in-process rate limiter used by AI completion and embedding engines.
 */
export function checkRateLimit(
  clientKey: string,
  maxPerWindow: number,
  windowMs = 60_000
): RateLimitResult {
  const now = Date.now();
  if (!rateBucket.has(clientKey) && rateBucket.size >= MAX_BUCKET_KEYS) {
    pruneExpiredBuckets(windowMs, now);
    if (rateBucket.size >= MAX_BUCKET_KEYS)
      return { allowed: false, retryAfterSeconds: Math.ceil(windowMs / 1000) };
  }

  const windowStart = now - windowMs;
  const history = (rateBucket.get(clientKey) || []).filter((ts) => ts > windowStart);

  if (history.length >= maxPerWindow) {
    rateBucket.set(clientKey, history);
    const oldest = history[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    return { allowed: false, retryAfterSeconds };
  }

  history.push(now);
  rateBucket.set(clientKey, history);
  return { allowed: true, retryAfterSeconds: 0 };
}
