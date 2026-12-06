import { db } from "@/lib/db";
import { Errors } from "@/lib/http-error";
import { requireOwner, type SessionUser } from "@/lib/auth/guards";
import { computeShippingPaise } from "@/lib/shipping";
import { canAdminTransition, canUserCancel } from "@/lib/orders/transitions";
import type { CheckoutInput } from "@/lib/validation/checkout";
import { OrderStatus, PaymentStatus, type Prisma } from "@/generated/prisma/client";

export const orderDetailInclude = {
  items: {
    orderBy: { id: "asc" },
    include: {
      product: {
        select: { slug: true, imageUrl: true, category: { select: { name: true, slug: true } } },
      },
    },
  },
  shippingAddress: true,
  user: { select: { id: true, name: true, email: true } },
} as const satisfies Prisma.OrderInclude;

export type OrderDetail = Prisma.OrderGetPayload<{ include: typeof orderDetailInclude }>;

function isUniqueConstraintError(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: unknown }).code === "P2002";
}

/**
 * Places an order from the authenticated user's DB cart inside a single ACID transaction:
 * 1. Idempotency check on `(userId, idempotencyKey)` so double submits return the same order.
 * 2. Re-reads every product's current price & stock from PostgreSQL (ignores any client prices).
 * 3. Uses conditional row-locking updates (`WHERE id = $1 AND archivedAt IS NULL AND stock >= $qty`)
 *    so concurrent checkouts can NEVER oversell stock below zero.
 * 4. Snapshots unit price, product name, and shipping address at purchase time, and empties the cart.
 */
export async function placeOrderFromCart(
  actor: SessionUser,
  input: CheckoutInput,
): Promise<{ order: OrderDetail; replay: boolean }> {
  const existingOrder = await db.order.findUnique({
    where: { userId_idempotencyKey: { userId: actor.id, idempotencyKey: input.idempotencyKey } },
    include: orderDetailInclude,
  });
  if (existingOrder) {
    return { order: existingOrder, replay: true };
  }

  try {
    const created = await db.$transaction(async (tx) => {
      const cart = await tx.cart.findUnique({
        where: { userId: actor.id },
        include: {
          items: {
            include: {
              product: {
                select: { id: true, name: true, pricePaise: true, stock: true, archivedAt: true },
              },
            },
          },
        },
      });

      if (!cart || cart.items.length === 0) {
        throw Errors.badRequest("EMPTY_CART", "Your cart is empty. Add items before checking out.");
      }

      // Resolve shipping address and create an immutable snapshot for this order.
      let addressFields: {
        fullName: string;
        phone: string;
        line1: string;
        line2?: string | null;
        city: string;
        state: string;
        postalCode: string;
        country: string;
      };

      if (input.addressMode === "saved") {
        const saved = await tx.address.findUnique({ where: { id: input.savedAddressId! } });
        if (!saved || !saved.isSaved) {
          throw Errors.notFound("Saved address");
        }
        requireOwner(saved.userId, actor);
        addressFields = {
          fullName: saved.fullName,
          phone: saved.phone,
          line1: saved.line1,
          line2: saved.line2,
          city: saved.city,
          state: saved.state,
          postalCode: saved.postalCode,
          country: saved.country,
        };
      } else {
        const addr = input.address!;
        addressFields = addr;
        if (input.saveAddress) {
          await tx.address.create({
            data: { ...addr, userId: actor.id, isSaved: true },
          });
        }
      }

      const snapshotAddress = await tx.address.create({
        data: {
          ...addressFields,
          userId: actor.id,
          isSaved: false,
        },
      });

      // Sort by productId so concurrent multi-item orders always acquire row locks in deterministic order.
      const sortedItems = [...cart.items].sort((a, b) => a.productId.localeCompare(b.productId));

      let subtotalPaise = 0;
      const orderItemsData: Array<{
        productId: string;
        productName: string;
        unitPricePaise: number;
        quantity: number;
      }> = [];

      for (const item of sortedItems) {
        if (item.product.archivedAt !== null) {
          throw Errors.conflict(
            "PRODUCT_ARCHIVED",
            `"${item.product.name}" is no longer available. Please remove it from your cart.`,
          );
        }

        const dec = await tx.product.updateMany({
          where: {
            id: item.productId,
            archivedAt: null,
            stock: { gte: item.quantity },
          },
          data: { stock: { decrement: item.quantity } },
        });

        if (dec.count === 0) {
          const latest = await tx.product.findUnique({
            where: { id: item.productId },
            select: { name: true, stock: true, archivedAt: true },
          });
          if (!latest || latest.archivedAt !== null) {
            throw Errors.conflict("PRODUCT_ARCHIVED", `"${item.product.name}" is no longer available.`);
          }
          if (latest.stock <= 0) {
            throw Errors.conflict(
              "OUT_OF_STOCK",
              `"${latest.name}" just went out of stock. Please update your cart.`,
            );
          }
          throw Errors.conflict(
            "INSUFFICIENT_STOCK",
            `Only ${latest.stock} available in stock for "${latest.name}" (you requested ${item.quantity}).`,
          );
        }

        // Re-read authoritative price inside the transaction after locking the row.
        const lockedProduct = await tx.product.findUniqueOrThrow({
          where: { id: item.productId },
          select: { name: true, pricePaise: true },
        });

        subtotalPaise += lockedProduct.pricePaise * item.quantity;
        orderItemsData.push({
          productId: item.productId,
          productName: lockedProduct.name,
          unitPricePaise: lockedProduct.pricePaise,
          quantity: item.quantity,
        });
      }

      const shippingPaise = computeShippingPaise(subtotalPaise);
      const totalPaise = subtotalPaise + shippingPaise;

      const order = await tx.order.create({
        data: {
          userId: actor.id,
          status: OrderStatus.PENDING,
          paymentMethod: input.paymentMethod,
          paymentStatus: input.paymentMethod === "MOCK_CARD" ? PaymentStatus.PAID : PaymentStatus.PENDING,
          subtotalPaise,
          shippingPaise,
          totalPaise,
          shippingAddressId: snapshotAddress.id,
          idempotencyKey: input.idempotencyKey,
          items: { create: orderItemsData },
        },
        include: orderDetailInclude,
      });

      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

      return order;
    });

    return { order: created, replay: false };
  } catch (err) {
    // Handle exact simultaneous double-submit race on `(userId, idempotencyKey)`.
    if (isUniqueConstraintError(err)) {
      const winner = await db.order.findUnique({
        where: { userId_idempotencyKey: { userId: actor.id, idempotencyKey: input.idempotencyKey } },
        include: orderDetailInclude,
      });
      if (winner) return { order: winner, replay: true };
    }
    throw err;
  }
}

export async function listUserOrders(userId: string) {
  return db.order.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: {
      items: { select: { id: true, productName: true, quantity: true, unitPricePaise: true } },
    },
  });
}

export async function getUserOrderById(orderId: string, actor: SessionUser): Promise<OrderDetail> {
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: orderDetailInclude,
  });
  if (!order) {
    throw Errors.notFound("Order");
  }
  // IDOR protection: User A can never read User B's order.
  requireOwner(order.userId, actor);
  return order;
}

/**
 * Customer cancellation: allowed ONLY while PENDING. Atomically marks CANCELLED and restores stock.
 */
export async function cancelUserOrder(orderId: string, actor: SessionUser): Promise<OrderDetail> {
  return db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!order) {
      throw Errors.notFound("Order");
    }
    requireOwner(order.userId, actor);

    if (!canUserCancel(order.status)) {
      throw Errors.conflict(
        "INVALID_STATUS_TRANSITION",
        `Cannot cancel this order because it is already ${order.status.toLowerCase()}. Orders can only be cancelled while pending.`,
      );
    }

    const updated = await tx.order.updateMany({
      where: { id: orderId, status: OrderStatus.PENDING },
      data: {
        status: OrderStatus.CANCELLED,
        cancelledAt: new Date(),
        paymentStatus: order.paymentStatus === PaymentStatus.PAID ? PaymentStatus.REFUNDED : PaymentStatus.PENDING,
      },
    });

    if (updated.count === 0) {
      throw Errors.conflict("INVALID_STATUS_TRANSITION", "Order status changed concurrently and can no longer be cancelled.");
    }

    const sortedItems = [...order.items].sort((a, b) => a.productId.localeCompare(b.productId));
    for (const item of sortedItems) {
      await tx.product.update({
        where: { id: item.productId },
        data: { stock: { increment: item.quantity } },
      });
    }

    return tx.order.findUniqueOrThrow({
      where: { id: orderId },
      include: orderDetailInclude,
    });
  });
}

/**
 * Admin order status transition: enforces the state machine and restores stock when cancelling.
 */
export async function adminUpdateOrderStatus(orderId: string, nextStatus: OrderStatus): Promise<OrderDetail> {
  return db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!order) {
      throw Errors.notFound("Order");
    }

    if (order.status === nextStatus) {
      return tx.order.findUniqueOrThrow({ where: { id: orderId }, include: orderDetailInclude });
    }

    if (!canAdminTransition(order.status, nextStatus)) {
      throw Errors.conflict(
        "INVALID_STATUS_TRANSITION",
        `Invalid status transition from ${order.status} to ${nextStatus}.`,
      );
    }

    let nextPaymentStatus = order.paymentStatus;
    if (nextStatus === OrderStatus.DELIVERED && order.paymentStatus === PaymentStatus.PENDING) {
      nextPaymentStatus = PaymentStatus.PAID;
    } else if (nextStatus === OrderStatus.CANCELLED && order.paymentStatus === PaymentStatus.PAID) {
      nextPaymentStatus = PaymentStatus.REFUNDED;
    }

    const updated = await tx.order.updateMany({
      where: { id: orderId, status: order.status },
      data: {
        status: nextStatus,
        paymentStatus: nextPaymentStatus,
        ...(nextStatus === OrderStatus.CANCELLED ? { cancelledAt: new Date() } : {}),
      },
    });

    if (updated.count === 0) {
      throw Errors.conflict("INVALID_STATUS_TRANSITION", "Order status changed concurrently; please refresh and retry.");
    }

    if (nextStatus === OrderStatus.CANCELLED) {
      const sortedItems = [...order.items].sort((a, b) => a.productId.localeCompare(b.productId));
      for (const item of sortedItems) {
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { increment: item.quantity } },
        });
      }
    }

    return tx.order.findUniqueOrThrow({
      where: { id: orderId },
      include: orderDetailInclude,
    });
  });
}
