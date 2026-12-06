import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { Role } from "@/generated/prisma/client";
import { GET as meGet } from "@/app/api/auth/me/route";
import { GET as profileGet, PATCH as profilePatch } from "@/app/api/profile/route";
import { POST as addrPost } from "@/app/api/profile/addresses/route";
import { DELETE as addrDelete } from "@/app/api/profile/addresses/[id]/route";
import { GET as cartGet, DELETE as cartDelete } from "@/app/api/cart/route";
import { POST as cartItemsPost } from "@/app/api/cart/items/route";
import { PATCH as cartItemPatch, DELETE as cartItemDelete } from "@/app/api/cart/items/[itemId]/route";
import { GET as ordersGet, POST as ordersPost } from "@/app/api/orders/route";
import { GET as orderDetailGet } from "@/app/api/orders/[id]/route";
import { POST as orderCancelPost } from "@/app/api/orders/[id]/cancel/route";
import { GET as adminStatsGet } from "@/app/api/admin/stats/route";
import { GET as adminProductsGet, POST as adminProductsPost } from "@/app/api/admin/products/route";
import { PATCH as adminProductPatch } from "@/app/api/admin/products/[id]/route";
import { GET as adminCategoriesGet, POST as adminCategoriesPost } from "@/app/api/admin/categories/route";
import { PATCH as adminCategoryPatch, DELETE as adminCategoryDelete } from "@/app/api/admin/categories/[id]/route";
import { GET as adminOrdersGet } from "@/app/api/admin/orders/route";
import { PATCH as adminOrderPatch } from "@/app/api/admin/orders/[id]/route";
import { GET as adminUsersGet } from "@/app/api/admin/users/route";
import { callRoute, resetTestDb, sessionCookieFor } from "./helpers";

describe("Authorization (401 guest, 403 role, DB role re-check, IDOR ownership, privilege escalation)", () => {
  let seed: Awaited<ReturnType<typeof resetTestDb>>;
  let adminCookie: string;
  let userACookie: string;
  let userBCookie: string;

  beforeAll(async () => {
    seed = await resetTestDb();
    adminCookie = await sessionCookieFor(seed.admin.id);
    userACookie = await sessionCookieFor(seed.userA.id);
    userBCookie = await sessionCookieFor(seed.userB.id);
  });

  it("returns 401 when a guest calls any protected user or admin API", async () => {
    const protectedCalls = [
      () => callRoute(meGet),
      () => callRoute(profileGet),
      () => callRoute(profilePatch, { method: "PATCH", body: { name: "Guest" } }),
      () => callRoute(cartGet),
      () => callRoute(cartDelete, { method: "DELETE" }),
      () => callRoute(cartItemsPost, { body: { productId: seed.products.book.id, quantity: 1 } }),
      () => callRoute(ordersGet),
      () => callRoute(ordersPost, { body: {} }),
      () => callRoute(adminStatsGet),
      () => callRoute(adminProductsGet, { url: "http://localhost:3000/api/admin/products" }),
      () => callRoute(adminCategoriesGet),
      () => callRoute(adminOrdersGet, { url: "http://localhost:3000/api/admin/orders" }),
      () => callRoute(adminUsersGet),
    ];

    for (const invoke of protectedCalls) {
      const res = await invoke();
      expect(res.status).toBe(401);
    }
  });

  it("returns 403 when a logged-in USER calls any admin API directly", async () => {
    const adminEndpoints = [
      () => callRoute(adminStatsGet, { cookie: userACookie }),
      () => callRoute(adminProductsGet, { url: "http://localhost:3000/api/admin/products", cookie: userACookie }),
      () =>
        callRoute(adminProductsPost, {
          cookie: userACookie,
          body: {
            name: "Unauthorized Product",
            description: "Should never be created.",
            pricePaise: 50000,
            stock: 5,
            categoryId: seed.categories.books.id,
          },
        }),
      () =>
        callRoute(adminProductPatch, {
          method: "PATCH",
          cookie: userACookie,
          body: { stock: 999 },
          ctx: { params: Promise.resolve({ id: seed.products.book.id }) },
        }),
      () => callRoute(adminCategoriesGet, { cookie: userACookie }),
      () => callRoute(adminCategoriesPost, { cookie: userACookie, body: { name: "Forbidden Cat" } }),
      () =>
        callRoute(adminCategoryPatch, {
          method: "PATCH",
          cookie: userACookie,
          body: { name: "Renamed" },
          ctx: { params: Promise.resolve({ id: seed.categories.books.id }) },
        }),
      () =>
        callRoute(adminCategoryDelete, {
          method: "DELETE",
          cookie: userACookie,
          ctx: { params: Promise.resolve({ id: seed.categories.books.id }) },
        }),
      () => callRoute(adminOrdersGet, { url: "http://localhost:3000/api/admin/orders", cookie: userACookie }),
      () =>
        callRoute(adminOrderPatch, {
          method: "PATCH",
          cookie: userACookie,
          body: { status: "CONFIRMED" },
          ctx: { params: Promise.resolve({ id: "nonexistent" }) },
        }),
      () => callRoute(adminUsersGet, { cookie: userACookie }),
    ];

    for (const invoke of adminEndpoints) {
      const res = await invoke();
      expect(res.status).toBe(403);
      expect(res.json.error.code).toBe("FORBIDDEN");
    }
  });

  it("re-checks the user's role from PostgreSQL on admin actions (demoted admin loses access immediately)", async () => {
    const tempAdmin = await db.user.create({
      data: {
        name: "Temp Admin",
        email: "temp-admin@shop.test",
        passwordHash: seed.admin.passwordHash,
        role: Role.ADMIN,
      },
    });
    const tempCookie = await sessionCookieFor(tempAdmin.id);

    const okRes = await callRoute(adminStatsGet, { cookie: tempCookie });
    expect(okRes.status).toBe(200);

    // Demote user in database while their signed JWT cookie is still valid:
    await db.user.update({ where: { id: tempAdmin.id }, data: { role: Role.USER } });

    const deniedRes = await callRoute(adminStatsGet, { cookie: tempCookie });
    expect(deniedRes.status).toBe(403);
    expect(deniedRes.json.error.code).toBe("FORBIDDEN");
  });

  it("ignores role='ADMIN' sent to PATCH /api/profile", async () => {
    const res = await callRoute(profilePatch, {
      method: "PATCH",
      cookie: userACookie,
      body: { name: "Asha Updated", role: "ADMIN" },
    });
    expect(res.status).toBe(200);
    expect(res.json.data.user.role).toBe("USER");

    const fromDb = await db.user.findUniqueOrThrow({ where: { id: seed.userA.id } });
    expect(fromDb.role).toBe("USER");
  });

  it("prevents IDOR across cart items, saved addresses, and orders (User B cannot read or mutate User A's resources)", async () => {
    // 1. User A saves an address -> User B cannot delete it
    const addrRes = await callRoute(addrPost, {
      cookie: userACookie,
      body: {
        fullName: "Asha Verma",
        phone: "9876543210",
        line1: "42 Indiranagar 100ft Rd",
        city: "Bengaluru",
        state: "Karnataka",
        postalCode: "560038",
      },
    });
    expect(addrRes.status).toBe(201);
    const ashaAddrId = addrRes.json.data.address.id as string;

    const idorAddr = await callRoute(addrDelete, {
      method: "DELETE",
      cookie: userBCookie,
      ctx: { params: Promise.resolve({ id: ashaAddrId }) },
    });
    expect(idorAddr.status).toBe(403);

    // 2. User A adds an item to cart -> User B cannot PATCH or DELETE User A's CartItem
    const addCartRes = await callRoute(cartItemsPost, {
      cookie: userACookie,
      body: { productId: seed.products.book.id, quantity: 2 },
    });
    expect(addCartRes.status).toBe(201);
    const ashaCartItemId = addCartRes.json.data.cart.items[0].id as string;

    const idorCartPatch = await callRoute(cartItemPatch, {
      method: "PATCH",
      cookie: userBCookie,
      body: { quantity: 1 },
      ctx: { params: Promise.resolve({ itemId: ashaCartItemId }) },
    });
    expect(idorCartPatch.status).toBe(403);

    const idorCartDelete = await callRoute(cartItemDelete, {
      method: "DELETE",
      cookie: userBCookie,
      ctx: { params: Promise.resolve({ itemId: ashaCartItemId }) },
    });
    expect(idorCartDelete.status).toBe(403);

    // 3. User B also cannot checkout using User A's savedAddressId!
    await callRoute(cartItemsPost, {
      cookie: userBCookie,
      body: { productId: seed.products.book.id, quantity: 1 },
    });
    const idorSavedAddrCheckout = await callRoute(ordersPost, {
      cookie: userBCookie,
      body: {
        addressMode: "saved",
        savedAddressId: ashaAddrId,
        paymentMethod: "COD",
        idempotencyKey: "idor-addr-checkout-key",
      },
    });
    expect(idorSavedAddrCheckout.status).toBe(403);

    // 4. User A places an order -> User B cannot GET or cancel User A's order!
    const orderRes = await callRoute(ordersPost, {
      cookie: userACookie,
      body: {
        addressMode: "saved",
        savedAddressId: ashaAddrId,
        paymentMethod: "COD",
        idempotencyKey: "asha-order-idor-test",
      },
    });
    expect(orderRes.status).toBe(201);
    const ashaOrderId = orderRes.json.data.order.id as string;

    const idorOrderRead = await callRoute(orderDetailGet, {
      cookie: userBCookie,
      ctx: { params: Promise.resolve({ id: ashaOrderId }) },
    });
    expect(idorOrderRead.status).toBe(403);

    const idorOrderCancel = await callRoute(orderCancelPost, {
      method: "POST",
      cookie: userBCookie,
      body: {},
      ctx: { params: Promise.resolve({ id: ashaOrderId }) },
    });
    expect(idorOrderCancel.status).toBe(403);

    // Sanity check: Admin CAN view all orders on /api/admin/orders
    const adminList = await callRoute(adminOrdersGet, {
      url: "http://localhost:3000/api/admin/orders",
      cookie: adminCookie,
    });
    expect(adminList.status).toBe(200);
    expect(adminList.json.data.orders.some((o: { id: string }) => o.id === ashaOrderId)).toBe(true);
  });
});
