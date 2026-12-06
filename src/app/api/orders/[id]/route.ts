import { ok, route } from "@/lib/api";
import { requireAuth } from "@/lib/auth/guards";
import { getUserOrderById } from "@/lib/data/orders";

export const GET = route<{ params: Promise<{ id: string }> }>(async (_req, ctx) => {
  const user = await requireAuth();
  const { id } = await ctx.params;
  const order = await getUserOrderById(id, user);
  return ok({ order });
});
