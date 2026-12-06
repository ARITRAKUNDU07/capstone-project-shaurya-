import { NextResponse, type NextRequest } from "next/server";
import { checkSessionToken, SESSION_COOKIE } from "@/lib/auth/token";
import { loginUrl } from "@/lib/auth/redirect";

/**
 * OPTIMISTIC gate only: it rejects guests (no / forged / expired token) before a protected page
 * renders and remembers where they were going. It is NOT the security boundary: every page and
 * API route still calls requireAuth()/requireRole(), which re-validate against the database.
 *
 * API routes are deliberately excluded so guests get a JSON 401 instead of an HTML redirect.
 */
export async function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const check = await checkSessionToken(token);
  if (check.status === "valid") return NextResponse.next();

  const { pathname, search } = request.nextUrl;
  const target = new URL(loginUrl(`${pathname}${search}`, check.status === "expired"), request.url);
  const res = NextResponse.redirect(target);
  if (check.status !== "missing") {
    // Drop a stale / forged cookie so it is not resent on every request.
    res.cookies.delete(SESSION_COOKIE);
  }
  return res;
}

export const config = {
  matcher: ["/cart/:path*", "/checkout/:path*", "/orders/:path*", "/profile/:path*", "/admin/:path*"],
};
