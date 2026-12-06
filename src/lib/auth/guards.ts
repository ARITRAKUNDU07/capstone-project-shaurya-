import { cookies } from "next/headers";
import { forbidden, redirect } from "next/navigation";
import { db } from "@/lib/db";
import type { Role } from "@/generated/prisma/client";
import { Errors } from "@/lib/http-error";
import { checkSessionToken, SESSION_COOKIE } from "@/lib/auth/token";
import { loginUrl } from "@/lib/auth/redirect";

/** The only user shape that ever leaves the data layer: never includes passwordHash. */
export const publicUserSelect = { id: true, name: true, email: true, role: true } as const;
export type SessionUser = { id: string; name: string; email: string; role: Role };

export type SessionState =
  | { status: "authenticated"; user: SessionUser }
  | { status: "anonymous"; reason: "missing" | "invalid" | "expired" | "unknown-user" };

/**
 * Resolve the current session: verify the JWT signature + expiry, then load the user (and thus the
 * CURRENT role) from the database. A deleted user or a changed role takes effect immediately.
 */
export async function getSessionState(): Promise<SessionState> {
  const store = await cookies();
  const check = await checkSessionToken(store.get(SESSION_COOKIE)?.value);
  if (check.status !== "valid") return { status: "anonymous", reason: check.status };
  const user = await db.user.findUnique({ where: { id: check.userId }, select: publicUserSelect });
  if (!user) return { status: "anonymous", reason: "unknown-user" };
  return { status: "authenticated", user };
}

/** For UI that merely adapts to login state (e.g. the header). Never throws. */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const state = await getSessionState();
  return state.status === "authenticated" ? state.user : null;
}

/**
 * Require a logged-in user. Throws HttpError 401 otherwise.
 * Use at the top of EVERY protected route handler / server action / data function.
 */
export async function requireAuth(): Promise<SessionUser> {
  const state = await getSessionState();
  if (state.status === "authenticated") return state.user;
  throw state.reason === "expired" ? Errors.sessionExpired() : Errors.unauthenticated();
}

/**
 * Require a specific role. 401 when logged out, 403 when the role is wrong.
 * Always re-reads the user's current role from PostgreSQL via requireAuth(), never from the JWT or client.
 */
export async function requireRole(role: Role): Promise<SessionUser> {
  const user = await requireAuth();
  if (user.role !== role) throw Errors.forbidden();
  return user;
}

/**
 * Enforce resource ownership to prevent IDOR. Throws 403 Forbidden if `ownerUserId !== actor.id`.
 */
export function requireOwner(ownerUserId: string, actor: SessionUser): void {
  if (ownerUserId !== actor.id) {
    throw Errors.forbidden();
  }
}

/* ------------------------------------------------------------------------------------------ */
/* Page helpers: enforce auth/roles inside Server Components (independent of proxy.ts).       */
/* ------------------------------------------------------------------------------------------ */

/** Server Component guard: guests are sent to /login?next=<returnTo>. */
export async function requireAuthPage(returnTo: string): Promise<SessionUser> {
  const state = await getSessionState();
  if (state.status !== "authenticated") {
    redirect(loginUrl(returnTo, state.reason === "expired"));
  }
  return state.user;
}

/**
 * Server Component guard for role-restricted pages (e.g. /admin).
 * Guests are redirected to /login?next=<returnTo>; logged-in users with the wrong role get HTTP 403.
 */
export async function requireRolePage(role: Role, returnTo: string): Promise<SessionUser> {
  const user = await requireAuthPage(returnTo);
  if (user.role !== role) {
    forbidden();
  }
  return user;
}
