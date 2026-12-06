import type { Metadata } from "next";
import Link from "next/link";
import { requireAuthPage } from "@/lib/auth/guards";
import { listUserOrders } from "@/lib/data/orders";
import { formatINR } from "@/lib/money";
import { PAYMENT_METHOD_LABELS } from "@/lib/orders/transitions";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { buttonClasses } from "@/components/ui/button";

export const metadata: Metadata = { title: "My orders" };

const dateFmt = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

export default async function OrdersPage() {
  const user = await requireAuthPage("/orders");
  const orders = await listUserOrders(user.id);

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-bold">My orders</h1>
          <p className="mt-1 text-sm text-muted">Track delivery progress or cancel pending orders.</p>
        </div>
        <Link href="/" className="text-sm font-semibold text-brand hover:underline">
          Continue shopping →
        </Link>
      </div>

      {orders.length === 0 ? (
        <section className="mt-6 rounded-3xl border border-dashed border-line bg-card px-6 py-16 text-center">
          <h2 className="font-display text-2xl font-bold">No orders yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            Once you complete checkout, your order history and tracking updates will appear right here.
          </p>
          <div className="mt-6">
            <Link href="/" className={buttonClasses("primary", "lg")}>
              Start shopping
            </Link>
          </div>
        </section>
      ) : (
        <ul className="mt-6 space-y-4">
          {orders.map((order) => {
            const totalUnits = order.items.reduce((s, i) => s + i.quantity, 0);
            return (
              <li key={order.id} data-testid="order-card" className="rounded-2xl border border-line bg-card p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3.5">
                  <div>
                    <p className="font-display text-lg font-bold">
                      Order #{order.number}
                    </p>
                    <p className="text-xs text-muted">
                      Placed {dateFmt.format(order.createdAt)} · {PAYMENT_METHOD_LABELS[order.paymentMethod]}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <OrderStatusBadge status={order.status} />
                    <p className="font-display text-xl font-bold">{formatINR(order.totalPaise)}</p>
                  </div>
                </div>

                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <p className="text-muted">
                    {totalUnits} {totalUnits === 1 ? "item" : "items"}:{" "}
                    <span className="text-ink">
                      {order.items.map((i) => `${i.productName} ×${i.quantity}`).join(", ")}
                    </span>
                  </p>
                  <Link href={`/orders/${order.id}`} className={buttonClasses("secondary", "sm")}>
                    View details
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
