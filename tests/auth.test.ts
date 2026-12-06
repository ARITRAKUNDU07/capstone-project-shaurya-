import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { POST as registerRoute } from "@/app/api/auth/register/route";
import { POST as loginRoute } from "@/app/api/auth/login/route";
import { POST as logoutRoute } from "@/app/api/auth/logout/route";
import { GET as meRoute } from "@/app/api/auth/me/route";
import { callRoute, expiredSessionCookieFor, resetTestDb } from "./helpers";

describe("Authentication (register, login, logout, session JWT & rate limits)", () => {
  let seed: Awaited<ReturnType<typeof resetTestDb>>;

  beforeAll(async () => {
    seed = await resetTestDb();
  });

  it("rejects invalid registration input with 422 field-level errors", async () => {
    const res = await callRoute(registerRoute, {
      body: { name: "A", email: "bad-email", password: "short", confirmPassword: "mismatch" },
    });
    expect(res.status).toBe(422);
    expect(res.json.error.fieldErrors.name).toBeDefined();
    expect(res.json.error.fieldErrors.email).toBeDefined();
    expect(res.json.error.fieldErrors.password).toBeDefined();
    expect(res.json.error.fieldErrors.confirmPassword).toBeDefined();
  });

  it("registers a USER with bcrypt cost 12, strips client role=ADMIN, sets httpOnly SameSite=Lax cookie, and never returns password/hash", async () => {
    const res = await callRoute(registerRoute, {
      body: {
        name: "Meera Rao",
        email: "  Meera@Shop.Test ",
        password: "Password123",
        confirmPassword: "Password123",
        role: "ADMIN",
      },
    });

    expect(res.status).toBe(201);
    expect(res.json.data.user.email).toBe("meera@shop.test");
    expect(res.json.data.user.role).toBe("USER");
    expect(JSON.stringify(res.json)).not.toMatch(/password|hash/i);

    const setCookie = res.setCookie ?? "";
    expect(setCookie).toMatch(/session=[^;]+/);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=lax/i);
    expect(setCookie).toMatch(/Max-Age=604800/i);

    const dbUser = await db.user.findUniqueOrThrow({ where: { email: "meera@shop.test" } });
    expect(dbUser.role).toBe("USER");
    expect(dbUser.passwordHash).toMatch(/^\$2[ab]\$12\$/);
    expect(dbUser.passwordHash).not.toBe("Password123");
  });

  it("rejects duplicate email registration (case-insensitive) with 409", async () => {
    const res = await callRoute(registerRoute, {
      body: {
        name: "Duplicate",
        email: "ASHA@SHOP.TEST",
        password: "Password123",
        confirmPassword: "Password123",
      },
    });
    expect(res.status).toBe(409);
    expect(res.json.error.code).toBe("EMAIL_TAKEN");
    expect(res.json.error.fieldErrors.email).toBeDefined();
  });

  it("returns generic 'Invalid email or password' for both wrong password and unknown email", async () => {
    const wrongPw = await callRoute(loginRoute, {
      body: { email: "asha@shop.test", password: "WrongPassword1" },
    });
    const unknownEmail = await callRoute(loginRoute, {
      body: { email: "nonexistent@shop.test", password: "WrongPassword1" },
    });

    expect(wrongPw.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPw.json.error.message).toBe("Invalid email or password");
    expect(unknownEmail.json.error.message).toBe("Invalid email or password");
    expect(wrongPw.json.error.code).toBe(unknownEmail.json.error.code);
  });

  it("logs in with valid credentials, resolves /api/auth/me, and clears cookie on logout", async () => {
    const loginRes = await callRoute(loginRoute, {
      body: { email: "asha@shop.test", password: "User@12345" },
    });
    expect(loginRes.status).toBe(200);
    expect(JSON.stringify(loginRes.json)).not.toMatch(/password|hash/i);
    const cookie = loginRes.setCookie!.split(";")[0]!;

    const meRes = await callRoute(meRoute, { cookie });
    expect(meRes.status).toBe(200);
    expect(meRes.json.data.user.email).toBe("asha@shop.test");

    const logoutRes = await callRoute(logoutRoute, { method: "POST", body: {}, cookie });
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.setCookie).toMatch(/session=;/);
    expect(logoutRes.setCookie).toMatch(/Max-Age=0/i);
  });

  it("rejects expired session tokens with 401 SESSION_EXPIRED", async () => {
    const expiredCookie = await expiredSessionCookieFor(seed.userA.id);
    const res = await callRoute(meRoute, { cookie: expiredCookie });
    expect(res.status).toBe(401);
    expect(res.json.error.code).toBe("SESSION_EXPIRED");
  });

  it("rate limits repeated login failures with 429 and Retry-After header", async () => {
    const targetEmail = "bruteforce@shop.test";
    for (let i = 0; i < 5; i++) {
      const r = await callRoute(loginRoute, {
        body: { email: targetEmail, password: "BadPassword1" },
        headers: { "x-forwarded-for": "203.0.113.10" },
      });
      expect(r.status).toBe(401);
    }

    const blocked = await callRoute(loginRoute, {
      body: { email: targetEmail, password: "BadPassword1" },
      headers: { "x-forwarded-for": "203.0.113.10" },
    });
    expect(blocked.status).toBe(429);
    expect(blocked.json.error.code).toBe("RATE_LIMITED");
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
  });

  it("blocks cross-origin POST requests with 403 BAD_ORIGIN", async () => {
    const res = await callRoute(loginRoute, {
      body: { email: "asha@shop.test", password: "User@12345" },
      headers: { origin: "https://attacker.example" },
    });
    expect(res.status).toBe(403);
    expect(res.json.error.code).toBe("BAD_ORIGIN");
  });
});
