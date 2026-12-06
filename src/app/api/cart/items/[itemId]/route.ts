import { db } from "@/lib/db";
import { ok, parseJson, route } from "@/lib/api";
import { requireAuth, requireOwner } from "@/lib/auth/guards";
import { Errors } from "@/lib/http-error";
import { updateCartItemSchema } from "@/lib/validation/cart";
import { getCartView } from "@/lib/data/cart";

export const PATCH = route<{ params: Promise<{ itemId: string }> }>(async (req, ctx) => {
  const user = await requireAuth();
  const { itemId } = await ctx.params;
  const { quantity } = await parseJson(req, updateCartItemSchema);

  const item = await db.cartItem.findUnique({
    where: { id: itemId },
    include: {
      cart: { select: { userId: true } },
      product: { select: { name: true, stock: true, archivedAt: true } },
    },
  });

  if (!item) {
    throw Errors.notFound("Cart item");
  }

  // IDOR protection: users may only modify items belonging to their own cart.
  requireOwner(item.cart.userId, user);

  if (item.product.archivedAt !== null) {
    throw Errors.conflict("PRODUCT_ARCHIVED", `"${item.product.name}" is no longer available. Please remove it from your cart.`);
  }

  if (item.product.stock <= 0) {
    throw Errors.conflict("OUT_OF_STOCK", `"${item.product.name}" is currently out of stock.`);
  }

  if (quantity > item.product.stock) {
    throw Errors.conflict(
      "INSUFFICIENT_STOCK",
      `Only ${item.product.stock} available in stock for "${item.product.name}".`,
    );
  }

  await db.cartItem.update({
    where: { id: itemId },
    data: { quantity },
  });

  const cart = await getCartView(user.id);
  return ok({ cart });
});

export const DELETE = route<{ params: Promise<{ itemId: string }> }>(async (_req, ctx) => {
  const user = await requireAuth();
  const { itemId } = await ctx.params;

  const item = await db.cartItem.findUnique({
    where: { id: itemId },
    include: { cart: { select: { userId: true } } },
  });

  if (!item) {
    throw Errors.notFound("Cart item");
  }

  // IDOR protection: users may only remove items belonging to their own cart.
  requireOwner(item.cart.userId, user);

  await db.cartItem.delete({ where: { id: itemId } });

  const cart = await getCartView(user.id);
  return ok({ cart });
});
