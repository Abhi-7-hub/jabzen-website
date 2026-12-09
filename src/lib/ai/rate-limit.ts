const rateBucket = new Map<string, number[]>();

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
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
