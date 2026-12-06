import { db } from "@/lib/db";
import { OrderStatus, Role } from "@/generated/prisma/client";

export const LOW_STOCK_THRESHOLD = 5;

export async function getAdminStats() {
  const [revenueAgg, orderCount, customerCount, lowStockProducts] = await Promise.all([
    db.order.aggregate({
      where: { status: { not: OrderStatus.CANCELLED } },
      _sum: { totalPaise: true },
    }),
    db.order.count(),
    db.user.count({ where: { role: Role.USER } }),
    db.product.findMany({
      where: { archivedAt: null, stock: { lte: LOW_STOCK_THRESHOLD } },
      orderBy: [{ stock: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        slug: true,
        stock: true,
        pricePaise: true,
        category: { select: { id: true, name: true } },
      },
    }),
  ]);

  return {
    revenuePaise: revenueAgg._sum.totalPaise ?? 0,
    orderCount,
    customerCount,
    lowStockProducts,
  };
}
