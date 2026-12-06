import { HttpError } from "@/lib/http-error";

/**
 * Fixed-window, in-memory rate limiter.
 *
 * Trade-off (also documented in the README): state lives in the Node process, so with several
 * server instances each one counts separately. Swap `store` for Redis/Postgres to share limits.
 */
type Bucket = { count: number; resetAt: number };

const globalForLimiter = globalThis as unknown as { __rateLimitStore?: Map<string, Bucket> };
const store: Map<string, Bucket> = (globalForLimiter.__rateLimitStore ??= new Map());

export type Limit = { limit: number; windowMs: number };

export const LIMITS = {
  loginPerAccount: { limit: 5, windowMs: 15 * 60 * 1000 },
  loginPerIp: { limit: 30, windowMs: 15 * 60 * 1000 },
  registerPerIp: { limit: 5, windowMs: 60 * 60 * 1000 },
} as const satisfies Record<string, Limit>;

function sweep(now: number) {
  if (store.size < 5000) return;
  for (const [key, bucket] of store) {
    if (bucket.resetAt <= now) store.delete(key);
  }
}

/** Counts one hit against `key`. Throws HttpError(429) once the limit is exceeded. */
export function enforceRateLimit(key: string, { limit, windowMs }: Limit, now = Date.now()): void {
  sweep(now);
  const existing = store.get(key);
  if (!existing || existing.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  existing.count += 1;
  if (existing.count > limit) {
    const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    const minutes = Math.ceil(retryAfterSeconds / 60);
    throw new HttpError(
      429,
      "RATE_LIMITED",
      `Too many attempts. Please try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
      { headers: { "Retry-After": String(retryAfterSeconds) } },
    );
  }
}

/** Forget a key (used after a successful login). */
export function clearRateLimit(key: string): void {
  store.delete(key);
}

/** Test helper. */
export function resetRateLimits(): void {
  store.clear();
}

/**
 * Best-effort client IP. X-Forwarded-For is only trustworthy behind a reverse proxy you control;
 * this is documented in the README.
 */
export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}
