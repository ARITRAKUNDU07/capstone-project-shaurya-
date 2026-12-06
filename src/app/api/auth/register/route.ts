import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { parseJson, route } from "@/lib/api";
import { hashPassword } from "@/lib/password";
import { registerSchema } from "@/lib/validation/auth";
import { enforceRateLimit, getClientIp, LIMITS } from "@/lib/rate-limit";
import { HttpError } from "@/lib/http-error";
import { signSessionToken } from "@/lib/auth/token";
import { setSessionCookie } from "@/lib/auth/cookie";
import { publicUserSelect } from "@/lib/auth/guards";
import { Role } from "@/generated/prisma/client";

function isUniqueViolation(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: unknown }).code === "P2002";
}

const emailTaken = () =>
  new HttpError(409, "EMAIL_TAKEN", "An account with this email already exists.", {
    fieldErrors: { email: ["An account with this email already exists. Try logging in instead."] },
  });

/** Public. Always creates a USER: any `role` in the body is stripped by the schema and ignored. */
export const POST = route(async (req) => {
  enforceRateLimit(`register:ip:${getClientIp(req)}`, LIMITS.registerPerIp);

  const input = await parseJson(req, registerSchema);

  if (await db.user.findUnique({ where: { email: input.email }, select: { id: true } })) {
    throw emailTaken();
  }

  const passwordHash = await hashPassword(input.password);
  let user;
  try {
    user = await db.user.create({
      data: { name: input.name, email: input.email, passwordHash, role: Role.USER },
      select: publicUserSelect,
    });
  } catch (err) {
    // Two simultaneous registrations with the same email: the unique index decides.
    if (isUniqueViolation(err)) throw emailTaken();
    throw err;
  }

  const res = NextResponse.json({ data: { user } }, { status: 201 });
  setSessionCookie(res, await signSessionToken(user.id));
  return res;
});
