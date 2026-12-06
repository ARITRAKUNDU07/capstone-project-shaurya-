import { ok, route } from "@/lib/api";
import { requireAuth } from "@/lib/auth/guards";
import { cancelUserOrder } from "@/lib/data/orders";

export const POST = route<{ params: Promise<{ id: string }> }>(async (_req, ctx) => {
  const user = await requireAuth();
  const { id } = await ctx.params;
  const order = await cancelUserOrder(id, user);
  return ok({ order });
});
