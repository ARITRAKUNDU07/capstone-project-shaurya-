import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { Role } from "@/generated/prisma/client";
import { GET as productsGet } from "@/app/api/products/route";
import { GET as productSlugGet } from "@/app/api/products/[slug]/route";
import { POST as cartItemsPost } from "@/app/api/cart/items/route";
import { PATCH as cartItemPatch } from "@/app/api/cart/items/[itemId]/route";
import { POST as ordersPost } from "@/app/api/orders/route";
import { GET as orderDetailGet } from "@/app/api/orders/[id]/route";
import { POST as orderCancelPost } from "@/app/api/orders/[id]/cancel/route";
import { PATCH as adminProductPatch } from "@/app/api/admin/products/[id]/route";
import { PATCH as adminOrderPatch } from "@/app/api/admin/orders/[id]/route";
import { callRoute, resetTestDb, sessionCookieFor } from "./helpers";

const sampleAddress = {
  fullName: "Asha Verma",
  phone: "9876543210",
  line1: "18 Residency Road",
  city: "Bengaluru",
  state: "Karnataka",
  postalCode: "560025",
};

describe("Catalogue, Cart, Transactional Checkout, Anti-Oversell & Order Transitions", () => {
  let seed: Awaited<ReturnType<typeof resetTestDb>>;
  let adminCookie: string;
  let userACookie: string;
  let userBCookie: string;

  beforeEach(async () => {
    seed = await resetTestDb();
    adminCookie = await sessionCookieFor(seed.admin.id);
    userACookie = await sessionCookieFor(seed.userA.id);
    userBCookie = await sessionCookieFor(seed.userB.id);
  });

  it("filters catalogue by search/price/category and hides archived products", async () => {
    // Archive headphones via admin API
    const arch = await callRoute(adminProductPatch, {
      method: "PATCH",
      cookie: adminCookie,
      body: { archived: true },
      ctx: { params: Promise.resolve({ id: seed.products.headphones.id }) },
    });
    expect(arch.status).toBe(200);

    const listRes = await callRoute(productsGet, {
      url: "http://localhost:3000/api/products?category=electronics",
    });
    expect(listRes.status).toBe(200);
    const slugs = listRes.json.data.products.map((p: { slug: string }) => p.slug);
    expect(slugs).not.toContain("aurora-wireless-headphones");
    expect(slugs).toContain("voltmax-power-bank");

    const detailArchived = await callRoute(productSlugGet, {
      ctx: { params: Promise.resolve({ slug: "aurora-wireless-headphones" }) },
    });
    expect(detailArchived.status).toBe(404);
  });

  it("enforces stock limits in the cart and ignores client-tampered prices", async () => {
    // Out-of-stock item rejected
    const outRes = await callRoute(cartItemsPost, {
      cookie: userACookie,
      body: { productId: seed.products.soldOutItem.id, quantity: 1 },
    });
    expect(outRes.status).toBe(409);
    expect(outRes.json.error.code).toBe("OUT_OF_STOCK");

    // Ordering more than available stock (stock = 2, requesting 3) fails with clear message
    const overRes = await callRoute(cartItemsPost, {
      cookie: userACookie,
      body: { productId: seed.products.powerBank.id, quantity: 3 },
    });
    expect(overRes.status).toBe(409);
    expect(overRes.json.error.code).toBe("INSUFFICIENT_STOCK");
    expect(overRes.json.error.message).toMatch(/Only 2 available in stock/);

    // Client sends forged pricePaise=100 for ₹299 book (29900 paise) -> server computes real price + ₹79 shipping
    const addBook = await callRoute(cartItemsPost, {
      cookie: userACookie,
      body: { productId: seed.products.book.id, quantity: 2, pricePaise: 100 },
    });
    expect(addBook.status).toBe(201);
    expect(addBook.json.data.cart.subtotalPaise).toBe(29900 * 2); // 59800 (< ₹999 threshold)
    expect(addBook.json.data.cart.shippingPaise).toBe(7900); // ₹79 shipping
    expect(addBook.json.data.cart.totalPaise).toBe(67700);

    // Updating quantity above stock via PATCH also fails with 409
    const addPb = await callRoute(cartItemsPost, {
      cookie: userACookie,
      body: { productId: seed.products.powerBank.id, quantity: 1 },
    });
    const pbItemId = addPb.json.data.cart.items.find(
      (i: { productId: string }) => i.productId === seed.products.powerBank.id,
    ).id as string;

    const patchOver = await callRoute(cartItemPatch, {
      method: "PATCH",
      cookie: userACookie,
      body: { quantity: 5 },
      ctx: { params: Promise.resolve({ itemId: pbItemId }) },
    });
    expect(patchOver.status).toBe(409);
    expect(patchOver.json.error.code).toBe("INSUFFICIENT_STOCK");
  });

  it("recalculates totals on checkout, preserves purchase price snapshot, and prevents double-submit via idempotencyKey", async () => {
    await callRoute(cartItemsPost, {
      cookie: userACookie,
      body: { productId: seed.products.powerBank.id, quantity: 1 },
    });

    const idemKey = "checkout-idem-key-001";
    const first = await callRoute(ordersPost, {
      cookie: userACookie,
      body: {
        addressMode: "new",
        address: sampleAddress,
        paymentMethod: "MOCK_CARD",
        idempotencyKey: idemKey,
        // Forged client totals:
        subtotalPaise: 1,
        totalPaise: 1,
      },
    });
    expect(first.status).toBe(201);
    expect(first.json.data.order.totalPaise).toBe(179900);
    expect(first.json.data.order.paymentStatus).toBe("PAID");

    // Duplicate submission with same idempotencyKey returns the exact same order without deducting stock again
    const second = await callRoute(ordersPost, {
      cookie: userACookie,
      body: {
        addressMode: "new",
        address: sampleAddress,
        paymentMethod: "MOCK_CARD",
        idempotencyKey: idemKey,
      },
    });
    expect(second.status).toBe(200);
    expect(second.json.data.replay).toBe(true);
    expect(second.json.data.order.id).toBe(first.json.data.order.id);

    const pbAfter = await db.product.findUniqueOrThrow({ where: { id: seed.products.powerBank.id } });
    expect(pbAfter.stock).toBe(1); // 2 - 1 = 1

    // Admin changes product price to ₹2,999; historical order keeps ₹1,799
    await callRoute(adminProductPatch, {
      method: "PATCH",
      cookie: adminCookie,
      body: { pricePaise: 299900 },
      ctx: { params: Promise.resolve({ id: seed.products.powerBank.id }) },
    });

    const fetchedOrder = await callRoute(orderDetailGet, {
      cookie: userACookie,
      ctx: { params: Promise.resolve({ id: first.json.data.order.id }) },
    });
    expect(fetchedOrder.json.data.order.items[0].unitPricePaise).toBe(179900);
    expect(fetchedOrder.json.data.order.totalPaise).toBe(179900);
  });

  it("never oversells under concurrent checkouts competing for limited stock", async () => {
    // VoltMax Power Bank has stock = 2. Create 5 distinct shoppers each requesting 1 unit simultaneously.
    const shoppers = await Promise.all(
      Array.from({ length: 5 }, async (_, i) => {
        const u = await db.user.create({
          data: {
            name: `Shopper ${i}`,
            email: `shopper${i}@shop.test`,
            passwordHash: seed.userA.passwordHash,
            role: Role.USER,
          },
        });
        const cookie = await sessionCookieFor(u.id);
        await callRoute(cartItemsPost, {
          cookie,
          body: { productId: seed.products.powerBank.id, quantity: 1 },
        });
        return { cookie, idx: i };
      }),
    );

    const results = await Promise.all(
      shoppers.map((s) =>
        callRoute(ordersPost, {
          cookie: s.cookie,
          body: {
            addressMode: "new",
            address: sampleAddress,
            paymentMethod: "COD",
            idempotencyKey: `concurrent-race-${s.idx}`,
          },
        }),
      ),
    );

    const succeeded = results.filter((r) => r.status === 201);
    const rejected = results.filter((r) => r.status === 409);

    expect(succeeded).toHaveLength(2);
    expect(rejected).toHaveLength(3);

    const finalProduct = await db.product.findUniqueOrThrow({ where: { id: seed.products.powerBank.id } });
    expect(finalProduct.stock).toBe(0);
  });

  it("enforces order status transitions and restores stock on cancellation", async () => {
    // Order 1: User A places order (stock 2 -> 0) and cancels while PENDING (stock 0 -> 2)
    await callRoute(cartItemsPost, {
      cookie: userACookie,
      body: { productId: seed.products.powerBank.id, quantity: 2 },
    });
    const order1Res = await callRoute(ordersPost, {
      cookie: userACookie,
      body: {
        addressMode: "new",
        address: sampleAddress,
        paymentMethod: "MOCK_CARD",
        idempotencyKey: "lifecycle-order-1",
      },
    });
    const order1Id = order1Res.json.data.order.id as string;
    expect((await db.product.findUniqueOrThrow({ where: { id: seed.products.powerBank.id } })).stock).toBe(0);

    const cancel1 = await callRoute(orderCancelPost, {
      method: "POST",
      cookie: userACookie,
      body: {},
      ctx: { params: Promise.resolve({ id: order1Id }) },
    });
    expect(cancel1.status).toBe(200);
    expect(cancel1.json.data.order.status).toBe("CANCELLED");
    expect(cancel1.json.data.order.paymentStatus).toBe("REFUNDED");
    expect((await db.product.findUniqueOrThrow({ where: { id: seed.products.powerBank.id } })).stock).toBe(2);

    // Order 2: User B places COD order -> Admin walks valid transitions & blocks invalid jumps
    await callRoute(cartItemsPost, {
      cookie: userBCookie,
      body: { productId: seed.products.powerBank.id, quantity: 1 },
    });
    const order2Res = await callRoute(ordersPost, {
      cookie: userBCookie,
      body: {
        addressMode: "new",
        address: sampleAddress,
        paymentMethod: "COD",
        idempotencyKey: "lifecycle-order-2",
      },
    });
    const order2Id = order2Res.json.data.order.id as string;

    // Invalid jump PENDING -> DELIVERED rejected
    const invalidJump = await callRoute(adminOrderPatch, {
      method: "PATCH",
      cookie: adminCookie,
      body: { status: "DELIVERED" },
      ctx: { params: Promise.resolve({ id: order2Id }) },
    });
    expect(invalidJump.status).toBe(409);

    // Valid PENDING -> CONFIRMED
    const conf = await callRoute(adminOrderPatch, {
      method: "PATCH",
      cookie: adminCookie,
      body: { status: "CONFIRMED" },
      ctx: { params: Promise.resolve({ id: order2Id }) },
    });
    expect(conf.status).toBe(200);

    // Customer can NO LONGER cancel once CONFIRMED
    const userCancelLate = await callRoute(orderCancelPost, {
      method: "POST",
      cookie: userBCookie,
      body: {},
      ctx: { params: Promise.resolve({ id: order2Id }) },
    });
    expect(userCancelLate.status).toBe(409);

    // Valid CONFIRMED -> SHIPPED -> DELIVERED (marks COD payment PAID)
    const ship = await callRoute(adminOrderPatch, {
      method: "PATCH",
      cookie: adminCookie,
      body: { status: "SHIPPED" },
      ctx: { params: Promise.resolve({ id: order2Id }) },
    });
    expect(ship.status).toBe(200);

    // Cannot cancel once SHIPPED even as admin
    const adminCancelShipped = await callRoute(adminOrderPatch, {
      method: "PATCH",
      cookie: adminCookie,
      body: { status: "CANCELLED" },
      ctx: { params: Promise.resolve({ id: order2Id }) },
    });
    expect(adminCancelShipped.status).toBe(409);

    const deliv = await callRoute(adminOrderPatch, {
      method: "PATCH",
      cookie: adminCookie,
      body: { status: "DELIVERED" },
      ctx: { params: Promise.resolve({ id: order2Id }) },
    });
    expect(deliv.status).toBe(200);
    expect(deliv.json.data.order.status).toBe("DELIVERED");
    expect(deliv.json.data.order.paymentStatus).toBe("PAID");
  });
});
