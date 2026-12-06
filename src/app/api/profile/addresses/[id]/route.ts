import { db } from "@/lib/db";
import { ok, route } from "@/lib/api";
import { requireAuth, requireOwner } from "@/lib/auth/guards";
import { Errors } from "@/lib/http-error";

export const DELETE = route<{ params: Promise<{ id: string }> }>(async (_req, ctx) => {
  const user = await requireAuth();
  const { id } = await ctx.params;

  const address = await db.address.findUnique({
    where: { id },
    include: { _count: { select: { orders: true } } },
  });

  if (!address || !address.isSaved) {
    throw Errors.notFound("Address");
  }

  // IDOR check: users may only delete their own saved addresses.
  requireOwner(address.userId, user);

  if (address._count.orders > 0) {
    await db.address.update({ where: { id }, data: { isSaved: false } });
  } else {
    await db.address.delete({ where: { id } });
  }

  return ok({ deleted: true });
});
