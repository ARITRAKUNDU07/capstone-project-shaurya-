import { SignJWT, jwtVerify, errors } from "jose";
import { HttpError } from "@/lib/http-error";

/**
 * Pure JWT helpers (no database, no Next APIs) so they can also run inside proxy.ts.
 * The token only identifies the user (`sub`). Role and existence are ALWAYS re-read from the
 * database by the guards, so a demoted/deleted user loses access immediately.
 */
export const SESSION_COOKIE = "session";
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

const ISSUER = "shaurya-store";
const AUDIENCE = "shaurya-store-web";

function getSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new HttpError(
      503,
      "JWT_SECRET_MISSING",
      "JWT_SECRET must be set to at least 32 characters in Environment Variables (and redeployed).",
    );
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(userId: string): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getSecret());
}

export type TokenCheck =
  | { status: "valid"; userId: string }
  | { status: "expired" }
  | { status: "invalid" }
  | { status: "missing" };

export async function checkSessionToken(token: string | undefined | null): Promise<TokenCheck> {
  if (!token) return { status: "missing" };
  try {
    const { payload } = await jwtVerify(token, getSecret(), {
      algorithms: ["HS256"],
      issuer: ISSUER,
      audience: AUDIENCE,
    });
    if (!payload.sub) return { status: "invalid" };
    return { status: "valid", userId: payload.sub };
  } catch (err) {
    if (err instanceof errors.JWTExpired) return { status: "expired" };
    return { status: "invalid" };
  }
}
