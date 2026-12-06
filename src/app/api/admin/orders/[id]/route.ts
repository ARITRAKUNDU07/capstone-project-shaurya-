import { ok, parseJson, route } from "@/lib/api";
import { requireRole } from "@/lib/auth/guards";
import { adminOrderStatusSchema } from "@/lib/validation/checkout";
import { adminUpdateOrderStatus } from "@/lib/data/orders";

export const PATCH = route<{ params: Promise<{ id: string }> }>(async (req, ctx) => {
  await requireRole("ADMIN");
  const { id } = await ctx.params;
  const { status } = await parseJson(req, adminOrderStatusSchema);
  const order = await adminUpdateOrderStatus(id, status);
  return ok({ order });
});
