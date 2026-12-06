import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireRolePage } from "@/lib/auth/guards";
import { orderDetailInclude } from "@/lib/data/orders";
import { OrdersManager } from "@/components/admin/orders-manager";

export const metadata: Metadata = { title: "Manage Orders · Admin" };

export default async function AdminOrdersPage() {
  await requireRolePage("ADMIN", "/admin/orders");

  const orders = await db.order.findMany({
    orderBy: { createdAt: "desc" },
    include: orderDetailInclude,
  });

  const serialised = orders.map((o) => ({
    id: o.id,
    number: o.number,
    status: o.status,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    subtotalPaise: o.subtotalPaise,
    shippingPaise: o.shippingPaise,
    totalPaise: o.totalPaise,
    createdAt: o.createdAt.toISOString(),
    user: o.user,
    shippingAddress: {
      fullName: o.shippingAddress.fullName,
      phone: o.shippingAddress.phone,
      line1: o.shippingAddress.line1,
      city: o.shippingAddress.city,
      state: o.shippingAddress.state,
      postalCode: o.shippingAddress.postalCode,
    },
    items: o.items.map((i) => ({
      id: i.id,
      productName: i.productName,
      quantity: i.quantity,
      unitPricePaise: i.unitPricePaise,
    })),
  }));

  return <OrdersManager initialOrders={serialised} />;
}
