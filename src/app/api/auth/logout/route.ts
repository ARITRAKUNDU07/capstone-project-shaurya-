import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { clearSessionCookie } from "@/lib/auth/cookie";

/** Idempotent: logging out when already logged out is still a success. Clears the cookie. */
export const POST = route(async () => {
  const res = NextResponse.json({ data: { loggedOut: true } });
  clearSessionCookie(res);
  return res;
});
