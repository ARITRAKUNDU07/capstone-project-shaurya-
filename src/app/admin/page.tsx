import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireRolePage } from "@/lib/auth/guards";
import { getAdminStats, LOW_STOCK_THRESHOLD } from "@/lib/data/admin";
import { formatINR } from "@/lib/money";
import { StockBadge } from "@/components/catalogue/stock-badge";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { buttonClasses } from "@/components/ui/button";

export const metadata: Metadata = { title: "Admin Overview" };

export default async function AdminOverviewPage() {
  await requireRolePage("ADMIN", "/admin");
  const [stats, recentOrders] = await Promise.all([
    getAdminStats(),
    db.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { user: { select: { name: true, email: true } } },
    }),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold">Store overview</h1>
        <p className="mt-1 text-sm text-muted">
          Live revenue (excluding cancelled orders), order volume, customer count and low-stock alerts.
        </p>
      </div>

      {/* KPI Cards */}
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-line bg-card p-5">
          <dt className="text-xs font-bold uppercase tracking-wider text-muted">Net revenue</dt>
          <dd className="mt-2 font-display text-3xl font-bold text-ink" data-testid="kpi-revenue">
            {formatINR(stats.revenuePaise)}
          </dd>
          <p className="mt-1 text-xs text-muted">Non-cancelled orders</p>
        </div>

        <div className="rounded-2xl border border-line bg-card p-5">
          <dt className="text-xs font-bold uppercase tracking-wider text-muted">Total orders</dt>
          <dd className="mt-2 font-display text-3xl font-bold text-ink" data-testid="kpi-orders">
            {stats.orderCount}
          </dd>
          <Link href="/admin/orders" className="mt-1 inline-block text-xs font-semibold text-brand hover:underline">
            Manage orders →
          </Link>
        </div>

        <div className="rounded-2xl border border-line bg-card p-5">
          <dt className="text-xs font-bold uppercase tracking-wider text-muted">Customers</dt>
          <dd className="mt-2 font-display text-3xl font-bold text-ink" data-testid="kpi-customers">
            {stats.customerCount}
          </dd>
          <Link href="/admin/users" className="mt-1 inline-block text-xs font-semibold text-brand hover:underline">
            View users →
          </Link>
        </div>

        <div className="rounded-2xl border border-line bg-card p-5">
          <dt className="text-xs font-bold uppercase tracking-wider text-muted">
            Low stock (≤ {LOW_STOCK_THRESHOLD})
          </dt>
          <dd className="mt-2 font-display text-3xl font-bold text-ink" data-testid="kpi-low-stock">
            {stats.lowStockProducts.length}
          </dd>
          <Link href="/admin/products" className="mt-1 inline-block text-xs font-semibold text-brand hover:underline">
            Restock inventory →
          </Link>
        </div>
      </dl>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Low-stock list */}
        <section aria-labelledby="low-stock-heading" className="rounded-3xl border border-line bg-card p-6 lg:col-span-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="low-stock-heading" className="font-display text-xl font-bold">
              Low-stock &amp; out-of-stock products
            </h2>
            <Link href="/admin/products" className={buttonClasses("secondary", "sm")}>
              Edit products
            </Link>
          </div>

          {stats.lowStockProducts.length === 0 ? (
            <p className="mt-5 rounded-xl border border-dashed border-line py-8 text-center text-sm text-muted">
              All active products are well stocked (above {LOW_STOCK_THRESHOLD} units).
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {stats.lowStockProducts.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div>
                    <p className="font-semibold text-ink">{p.name}</p>
                    <p className="text-xs text-muted">
                      {p.category.name} · {formatINR(p.pricePaise)}
                    </p>
                  </div>
                  <StockBadge stock={p.stock} />
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent orders */}
        <section aria-labelledby="recent-orders-heading" className="rounded-3xl border border-line bg-card p-6 lg:col-span-5">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="recent-orders-heading" className="font-display text-xl font-bold">
              Recent orders
            </h2>
            <Link href="/admin/orders" className="text-xs font-semibold text-brand hover:underline">
              All orders →
            </Link>
          </div>

          {recentOrders.length === 0 ? (
            <p className="mt-5 rounded-xl border border-dashed border-line py-8 text-center text-sm text-muted">
              No customer orders have been placed yet.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {recentOrders.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-2 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold">Order #{o.number}</p>
                    <p className="truncate text-xs text-muted">{o.user.name}</p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <OrderStatusBadge status={o.status} />
                    <span className="font-semibold">{formatINR(o.totalPaise)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
