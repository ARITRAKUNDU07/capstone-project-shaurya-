import { NextRequest } from "next/server";
import { SignJWT } from "jose";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { signSessionToken } from "@/lib/auth/token";
import { Role } from "@/generated/prisma/client";
import { testCookieStorage } from "./setup";

export async function resetTestDb() {
  await db.orderItem.deleteMany();
  await db.order.deleteMany();
  await db.cartItem.deleteMany();
  await db.cart.deleteMany();
  await db.address.deleteMany();
  await db.product.deleteMany();
  await db.category.deleteMany();
  await db.user.deleteMany();

  const [adminHash, userHash] = await Promise.all([
    hashPassword("Admin@12345"),
    hashPassword("User@12345"),
  ]);

  const [admin, userA, userB] = await Promise.all([
    db.user.create({
      data: { name: "Test Admin", email: "admin@shop.test", passwordHash: adminHash, role: Role.ADMIN },
    }),
    db.user.create({
      data: { name: "Asha Verma", email: "asha@shop.test", passwordHash: userHash, role: Role.USER },
    }),
    db.user.create({
      data: { name: "Rohan Mehta", email: "rohan@shop.test", passwordHash: userHash, role: Role.USER },
    }),
  ]);

  const [electronics, books] = await Promise.all([
    db.category.create({
      data: { name: "Electronics", slug: "electronics", description: "Audio and gadgets" },
    }),
    db.category.create({
      data: { name: "Books", slug: "books", description: "Timeless books" },
    }),
  ]);

  const [headphones, powerBank, soldOutItem, book] = await Promise.all([
    db.product.create({
      data: {
        name: "Aurora Wireless Headphones",
        slug: "aurora-wireless-headphones",
        description: "Over-ear ANC wireless headphones.",
        pricePaise: 499900, // ₹4,999
        stock: 10,
        categoryId: electronics.id,
      },
    }),
    db.product.create({
      data: {
        name: "VoltMax Power Bank",
        slug: "voltmax-power-bank",
        description: "Fast-charging compact power bank.",
        pricePaise: 179900, // ₹1,799
        stock: 2, // low stock for concurrency & oversell tests
        categoryId: electronics.id,
      },
    }),
    db.product.create({
      data: {
        name: "Sold Out Earbuds",
        slug: "sold-out-earbuds",
        description: "Out of stock test item.",
        pricePaise: 99900,
        stock: 0,
        categoryId: electronics.id,
      },
    }),
    db.product.create({
      data: {
        name: "Wings of Fire",
        slug: "wings-of-fire",
        description: "Autobiography of Dr. A.P.J. Abdul Kalam.",
        pricePaise: 29900, // ₹299 (below ₹999 free-shipping threshold)
        stock: 30,
        categoryId: books.id,
      },
    }),
  ]);

  return {
    admin,
    userA,
    userB,
    categories: { electronics, books },
    products: { headphones, powerBank, soldOutItem, book },
  };
}

export async function sessionCookieFor(userId: string): Promise<string> {
  const token = await signSessionToken(userId);
  return `session=${token}`;
}

export async function expiredSessionCookieFor(userId: string): Promise<string> {
  const secret = new TextEncoder().encode(process.env.JWT_SECRET!);
  const now = Math.floor(Date.now() / 1000);
  const expired = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuer("shaurya-store")
    .setAudience("shaurya-store-web")
    .setIssuedAt(now - 7200)
    .setExpirationTime(now - 3600)
    .sign(secret);
  return `session=${expired}`;
}

function parseCookieHeader(cookieHeader?: string): Map<string, string> {
  const map = new Map<string, string>();
  if (!cookieHeader) return map;
  for (const part of cookieHeader.split(";")) {
    const eq = part.indexOf("=");
    if (eq > 0) {
      map.set(part.slice(0, eq).trim(), part.slice(eq + 1).trim());
    }
  }
  return map;
}

export async function callRoute<Ctx = unknown>(
  handler: (req: NextRequest, ctx: Ctx) => Promise<Response>,
  opts: {
    method?: string;
    url?: string;
    body?: unknown;
    rawBody?: string;
    contentType?: string;
    cookie?: string;
    headers?: Record<string, string>;
    ctx?: Ctx;
  } = {},
) {
  const method = opts.method ?? (opts.body !== undefined || opts.rawBody !== undefined ? "POST" : "GET");
  const url = opts.url ?? "http://localhost:3000/api/test";
  const headers = new Headers({
    host: "localhost:3000",
    origin: "http://localhost:3000",
    ...(opts.body !== undefined ? { "content-type": opts.contentType ?? "application/json" } : {}),
    ...(opts.cookie ? { cookie: opts.cookie } : {}),
    ...opts.headers,
  });

  const body =
    opts.rawBody !== undefined
      ? opts.rawBody
      : opts.body !== undefined
        ? JSON.stringify(opts.body)
        : undefined;

  const req = new NextRequest(url, { method, headers, body });
  const jar = parseCookieHeader(opts.cookie);

  const res = await testCookieStorage.run(jar, () => handler(req, (opts.ctx ?? {}) as Ctx));
  let json: unknown = null;
  try {
    json = await res.json();
  } catch {
    // empty / non-json
  }
  return {
    status: res.status,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    json: json as any,
    headers: res.headers,
    setCookie: res.headers.get("set-cookie"),
  };
}
