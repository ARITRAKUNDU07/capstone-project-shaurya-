import { db } from "@/lib/db";
import { ok, route } from "@/lib/api";
import { requireRole } from "@/lib/auth/guards";
import { OrderStatus } from "@/generated/prisma/client";

export const GET = route(async () => {
  await requireRole("ADMIN");

  const users = await db.user.findMany({
    orderBy: [{ role: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
      orders: {
        select: { status: true, totalPaise: true },
      },
    },
  });

  const formatted = users.map((u) => {
    const validOrders = u.orders.filter((o) => o.status !== OrderStatus.CANCELLED);
    const totalSpentPaise = validOrders.reduce((s, o) => s + o.totalPaise, 0);
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      createdAt: u.createdAt,
      orderCount: u.orders.length,
      totalSpentPaise,
    };
  });

  return ok({ users: formatted });
});
