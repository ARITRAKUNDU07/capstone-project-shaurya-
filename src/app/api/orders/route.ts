import { NextResponse } from "next/server";
import { ok, parseJson, route } from "@/lib/api";
import { requireAuth } from "@/lib/auth/guards";
import { checkoutSchema } from "@/lib/validation/checkout";
import { listUserOrders, placeOrderFromCart } from "@/lib/data/orders";

export const GET = route(async () => {
  const user = await requireAuth();
  const orders = await listUserOrders(user.id);
  return ok({ orders });
});

export const POST = route(async (req) => {
  const user = await requireAuth();
  const input = await parseJson(req, checkoutSchema);
  const { order, replay } = await placeOrderFromCart(user, input);
  return NextResponse.json({ data: { order, replay } }, { status: replay ? 200 : 201 });
});
