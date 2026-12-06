import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { parseJson, route } from "@/lib/api";
import { requireAuth } from "@/lib/auth/guards";
import { Errors } from "@/lib/http-error";
import { addToCartSchema } from "@/lib/validation/cart";
import { getCartView } from "@/lib/data/cart";

export const POST = route(async (req) => {
  const user = await requireAuth();
  const { productId, quantity } = await parseJson(req, addToCartSchema);

  await db.$transaction(async (tx) => {
    const product = await tx.product.findUnique({
      where: { id: productId },
      select: { id: true, name: true, stock: true, archivedAt: true },
    });

    if (!product || product.archivedAt !== null) {
      throw Errors.notFound("Product");
    }

    if (product.stock <= 0) {
      throw Errors.conflict("OUT_OF_STOCK", `"${product.name}" is currently out of stock.`);
    }

    const cart = await tx.cart.upsert({
      where: { userId: user.id },
      update: {},
      create: { userId: user.id },
    });

    const existing = await tx.cartItem.findUnique({
      where: { cartId_productId: { cartId: cart.id, productId } },
    });

    const desiredQty = (existing?.quantity ?? 0) + quantity;
    if (desiredQty > product.stock) {
      const detail = existing
        ? `Only ${product.stock} available in stock for "${product.name}" (${existing.quantity} already in your cart).`
        : `Only ${product.stock} available in stock for "${product.name}".`;
      throw Errors.conflict("INSUFFICIENT_STOCK", detail);
    }

    if (existing) {
      await tx.cartItem.update({
        where: { id: existing.id },
        data: { quantity: desiredQty },
      });
    } else {
      await tx.cartItem.create({
        data: { cartId: cart.id, productId, quantity: desiredQty },
      });
    }
  });

  const cart = await getCartView(user.id);
  return NextResponse.json({ data: { cart } }, { status: 201 });
});
