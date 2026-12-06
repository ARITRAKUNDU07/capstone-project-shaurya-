import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { parseJson, route } from "@/lib/api";
import { hashPassword, verifyPassword } from "@/lib/password";
import { loginSchema } from "@/lib/validation/auth";
import { clearRateLimit, enforceRateLimit, getClientIp, LIMITS } from "@/lib/rate-limit";
import { HttpError } from "@/lib/http-error";
import { signSessionToken } from "@/lib/auth/token";
import { setSessionCookie } from "@/lib/auth/cookie";

// A real bcrypt hash computed once, compared against when the email is unknown so that response
// time does not reveal whether an account exists.
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashPassword("not-a-real-password-0"));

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

  const valid = await verifyPassword(password, user?.passwordHash ?? (await getDummyHash()));
  if (!user || !valid) throw INVALID();

  clearRateLimit(accountKey);

  // Explicitly build the response user so the hash can never be serialised.
  const publicUser = { id: user.id, name: user.name, email: user.email, role: user.role };
  const res = NextResponse.json({ data: { user: publicUser } });
  setSessionCookie(res, await signSessionToken(user.id));
  return res;
});
