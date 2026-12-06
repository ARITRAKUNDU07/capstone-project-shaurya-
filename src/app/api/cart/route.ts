import { db } from "@/lib/db";
import { ok, route } from "@/lib/api";
import { requireAuth } from "@/lib/auth/guards";
import { getCartView } from "@/lib/data/cart";

export const GET = route(async () => {
  const user = await requireAuth();
  const cart = await getCartView(user.id);
  return ok({ cart });
});

export const DELETE = route(async () => {
  const user = await requireAuth();
  await db.cartItem.deleteMany({ where: { cart: { userId: user.id } } });
  const cart = await getCartView(user.id);
  return ok({ cart });
});
