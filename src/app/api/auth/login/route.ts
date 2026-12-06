import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { parseJson, route } from "@/lib/api";
import { verifyPassword } from "@/lib/password";
import { loginSchema } from "@/lib/validation/auth";
import { clearRateLimit, enforceRateLimit, getClientIp, LIMITS } from "@/lib/rate-limit";
import { HttpError } from "@/lib/http-error";
import { signSessionToken } from "@/lib/auth/token";
import { setSessionCookie } from "@/lib/auth/cookie";

// Precomputed cost-12 bcrypt hash compared against when an email is unknown so response timing
// does not reveal whether an account exists—without spending extra cold-start CPU generating it.
const DUMMY_BCRYPT_HASH = "$2b$12$3lLwIn9FDkQnOwZozPvQrOs7J2p4uxhuAa8cSMByrarx27PM4CszC";

const INVALID = () => new HttpError(401, "INVALID_CREDENTIALS", "Invalid email or password");

export const POST = route(async (req) => {
  const ip = getClientIp(req);
  enforceRateLimit(`login:ip:${ip}`, LIMITS.loginPerIp);

  const { email, password } = await parseJson(req, loginSchema);

  const accountKey = `login:acct:${ip}:${email}`;
  enforceRateLimit(accountKey, LIMITS.loginPerAccount);

  const user = await db.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true, role: true, passwordHash: true },
  });

  const valid = await verifyPassword(password, user?.passwordHash ?? DUMMY_BCRYPT_HASH);
  if (!user || !valid) throw INVALID();

  clearRateLimit(accountKey);

  // Explicitly build the response user so the hash can never be serialised.
  const publicUser = { id: user.id, name: user.name, email: user.email, role: user.role };
  const res = NextResponse.json({ data: { user: publicUser } });
  setSessionCookie(res, await signSessionToken(user.id));
  return res;
});
