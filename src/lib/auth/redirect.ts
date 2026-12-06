/**
 * Only allow same-site relative paths as post-login destinations (prevents open redirects such as
 * `?next=https://evil.test`, `//evil.test` or `/\evil.test`).
 */
export function safeNextPath(next: string | null | undefined, fallback = "/"): string {
  if (!next) return fallback;
  if (!next.startsWith("/")) return fallback;
  if (next.startsWith("//") || next.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f]/.test(next)) return fallback;
  // Never bounce back to the auth pages themselves.
  if (/^\/(login|register)(\/|\?|$)/.test(next)) return fallback;
  return next;
}

export function loginUrl(returnTo: string, expired = false): string {
  const params = new URLSearchParams({ next: safeNextPath(returnTo) });
  if (expired) params.set("reason", "expired");
  return `/login?${params.toString()}`;
}
