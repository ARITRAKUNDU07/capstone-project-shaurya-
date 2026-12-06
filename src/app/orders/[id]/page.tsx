import type { Metadata } from "next";
import Link from "next/link";
import { forbidden, notFound } from "next/navigation";
import { requireAuthPage } from "@/lib/auth/guards";
import { HttpError } from "@/lib/http-error";
import { getUserOrderById } from "@/lib/data/orders";
import { formatINR } from "@/lib/money";
import {
  canUserCancel,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  type OrderStatusLiteral,
} from "@/lib/orders/transitions";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/orders/order-status-badge";
import { CancelOrderButton } from "@/components/orders/cancel-order-button";
import { ProductArtwork } from "@/components/catalogue/product-artwork";
import { Alert } from "@/components/ui/alert";

export const metadata: Metadata = { title: "Order details" };

const PROGRESS_STEPS: OrderStatusLiteral[] = ["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED"];

const dateFmt = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

export default async function OrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ placed?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireAuthPage(`/orders/${id}`);

  let order;
  try {
    order = await getUserOrderById(id, user);
  } catch (err) {
    if (err instanceof HttpError && err.status === 404) notFound();
    if (err instanceof HttpError && err.status === 403) forbidden();
    throw err;
  }

  const currentStepIdx = PROGRESS_STEPS.indexOf(order.status);

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-2 text-sm text-muted">
        <Link href="/orders" className="hover:text-brand">
          ← Back to my orders
        </Link>
      </nav>

      {sp.placed === "1" ? (
        <div className="mb-6">
          <Alert tone="success">
            Order #{order.number} confirmed! Thank you for shopping with Shaurya Store—we&apos;ve reserved your items.
          </Alert>
        </div>
      ) : null}

      <header className="flex flex-wrap items-start justify-between gap-4 rounded-3xl border border-line bg-card p-6 sm:p-7">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold sm:text-3xl" data-testid="order-heading">
              Order #{order.number}
            </h1>
            <OrderStatusBadge status={order.status} />
            <PaymentStatusBadge status={order.paymentStatus} />
          </div>
          <p className="mt-1.5 text-sm text-muted">
            Placed on {dateFmt.format(order.createdAt)} · {PAYMENT_METHOD_LABELS[order.paymentMethod]}
          </p>
        </div>

        {canUserCancel(order.status) ? <CancelOrderButton orderId={order.id} /> : null}
      </header>

      {/* Progress Tracker */}
      {order.status === "CANCELLED" ? (
        <div className="mt-5">
          <Alert tone="error">
            This order was cancelled{order.cancelledAt ? ` on ${dateFmt.format(order.cancelledAt)}` : ""}. Reserved stock has been returned to inventory.
          </Alert>
        </div>
      ) : (
        <section aria-label="Order progress" className="mt-5 rounded-2xl border border-line bg-card p-5">
          <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {PROGRESS_STEPS.map((step, idx) => {
              const reached = idx <= currentStepIdx;
              return (
                <li
                  key={step}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-bold uppercase tracking-wider ${
                    reached ? "border-brand/40 bg-brand-soft text-brand-dark" : "border-line bg-paper text-muted"
                  }`}
                >
                  <span className="block text-[10px] opacity-75">Step {idx + 1}</span>
                  {ORDER_STATUS_LABELS[step]}
                </li>
              );
            })}
          </ol>
        </section>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Purchased items (snapshotted price at time of purchase) */}
        <section aria-labelledby="items-heading" className="rounded-3xl border border-line bg-card p-6 lg:col-span-7">
          <h2 id="items-heading" className="font-display text-xl font-bold">
            Items purchased
          </h2>
          <p className="mt-0.5 text-xs text-muted">Prices shown are locked at the time of purchase.</p>

          <ul className="mt-4 divide-y divide-line">
            {order.items.map((item) => (
              <li key={item.id} className="flex items-center gap-3.5 py-3.5">
                <ProductArtwork
                  name={item.productName}
                  categorySlug={item.product.category.slug}
                  imageUrl={item.product.imageUrl}
                  size="thumb"
                />
                <div className="min-w-0 flex-1">
                  <Link href={`/products/${item.product.slug}`} className="font-semibold text-ink hover:text-brand">
                    {item.productName}
                  </Link>
                  <p className="text-xs text-muted">
                    Qty {item.quantity} ×{" "}
                    <span data-testid="order-item-unit-price">{formatINR(item.unitPricePaise)}</span>
                  </p>
                </div>
                <p className="font-semibold">{formatINR(item.unitPricePaise * item.quantity)}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* Shipping Address & Totals */}
        <div className="space-y-6 lg:col-span-5">
          <section aria-labelledby="delivery-heading" className="rounded-3xl border border-line bg-card p-6">
            <h2 id="delivery-heading" className="font-display text-lg font-bold">
              Delivery address
            </h2>
            <div className="mt-3 text-sm text-muted">
              <p className="font-semibold text-ink">{order.shippingAddress.fullName}</p>
              <p className="mt-0.5">
                {order.shippingAddress.line1}
                {order.shippingAddress.line2 ? `, ${order.shippingAddress.line2}` : ""}
              </p>
              <p>
                {order.shippingAddress.city}, {order.shippingAddress.state} — {order.shippingAddress.postalCode}
              </p>
              <p className="mt-1 text-xs">Phone: +91 {order.shippingAddress.phone}</p>
            </div>
          </section>

          <section aria-labelledby="totals-heading" className="rounded-3xl border border-line bg-card p-6">
            <h2 id="totals-heading" className="font-display text-lg font-bold">
              Payment summary
            </h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Subtotal</dt>
                <dd className="font-semibold">{formatINR(order.subtotalPaise)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Shipping</dt>
                <dd className="font-semibold">
                  {order.shippingPaise === 0 ? "Free" : formatINR(order.shippingPaise)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between border-t border-line pt-3">
                <dt className="text-base font-bold">Total</dt>
                <dd className="font-display text-2xl font-bold" data-testid="order-total">
                  {formatINR(order.totalPaise)}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </main>
  );
}
