import { db } from "@/lib/db";
import { ok, route } from "@/lib/api";
import { requireRole } from "@/lib/auth/guards";
import { ORDER_STATUSES, type OrderStatusLiteral } from "@/lib/orders/transitions";
import { orderDetailInclude } from "@/lib/data/orders";

export const GET = route(async (req) => {
  await requireRole("ADMIN");
  const statusParam = req.nextUrl.searchParams.get("status");
  const validStatus =
    statusParam && ORDER_STATUSES.includes(statusParam as OrderStatusLiteral)
      ? (statusParam as OrderStatusLiteral)
      : undefined;

  const orders = await db.order.findMany({
    where: validStatus ? { status: validStatus } : undefined,
    orderBy: { createdAt: "desc" },
    include: orderDetailInclude,
  });

  return ok({ orders });
});
