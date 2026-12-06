"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  allowedAdminNextStatuses,
  ORDER_STATUS_LABELS,
  ORDER_STATUSES,
  PAYMENT_METHOD_LABELS,
  type OrderStatusLiteral,
  type PaymentMethodLiteral,
} from "@/lib/orders/transitions";
import { formatINR } from "@/lib/money";
import { apiRequest } from "@/lib/client/api-client";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/orders/order-status-badge";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

export type AdminOrderRow = {
  id: string;
  number: number;
  status: OrderStatusLiteral;
  paymentMethod: PaymentMethodLiteral;
  paymentStatus: "PENDING" | "PAID" | "REFUNDED";
  subtotalPaise: number;
  shippingPaise: number;
  totalPaise: number;
  createdAt: string;
  user: { id: string; name: string; email: string };
  shippingAddress: {
    fullName: string;
    phone: string;
    line1: string;
    city: string;
    state: string;
    postalCode: string;
  };
  items: Array<{
    id: string;
    productName: string;
    quantity: number;
    unitPricePaise: number;
  }>;
};

const dateFmt = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

export function OrdersManager({ initialOrders }: { initialOrders: AdminOrderRow[] }) {
  const router = useRouter();
  const [orders, setOrders] = useState<AdminOrderRow[]>(initialOrders);
  const [statusFilter, setStatusFilter] = useState<"ALL" | OrderStatusLiteral>("ALL");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  async function transitionOrder(orderId: string, nextStatus: OrderStatusLiteral) {
    if (busyKey) return;
    setBanner(null);
    setBusyKey(`${orderId}:${nextStatus}`);
    const res = await apiRequest<{ order: AdminOrderRow }>(`/api/admin/orders/${orderId}`, {
      method: "PATCH",
      body: { status: nextStatus },
    });
    setBusyKey(null);
    if (!res.ok) {
      setBanner({ tone: "error", text: res.error.message });
      return;
    }
    setOrders((prev) => prev.map((o) => (o.id === orderId ? res.data.order : o)));
    setBanner({
      tone: "success",
      text: `Order #${res.data.order.number} updated to ${ORDER_STATUS_LABELS[nextStatus]}.`,
    });
    router.refresh();
  }

  const visible = statusFilter === "ALL" ? orders : orders.filter((o) => o.status === statusFilter);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Orders</h1>
        <p className="mt-1 text-sm text-muted">
          Review all customer orders and advance valid status transitions. Cancelling an order automatically restores stock.
        </p>
      </div>

      {banner ? <Alert tone={banner.tone}>{banner.text}</Alert> : null}

      {/* Status Filter */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-line bg-card p-3" role="group" aria-label="Filter orders by status">
        <button
          type="button"
          onClick={() => setStatusFilter("ALL")}
          className={`rounded-lg px-3 py-1.5 text-xs font-bold uppercase tracking-wider ${
            statusFilter === "ALL" ? "bg-brand text-white" : "bg-paper text-muted hover:text-ink"
          }`}
        >
          All ({orders.length})
        </button>
        {ORDER_STATUSES.map((st) => {
          const count = orders.filter((o) => o.status === st).length;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold uppercase tracking-wider ${
                statusFilter === st ? "bg-brand text-white" : "bg-paper text-muted hover:text-ink"
              }`}
            >
              {ORDER_STATUS_LABELS[st]} ({count})
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line bg-card py-14 text-center text-sm text-muted">
          No orders match this status filter.
        </p>
      ) : (
        <ul className="space-y-4">
          {visible.map((order) => {
            const nextStatuses = allowedAdminNextStatuses(order.status);
            return (
              <li key={order.id} data-testid="admin-order-card" className="rounded-3xl border border-line bg-card p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-xl font-bold">Order #{order.number}</h2>
                      <OrderStatusBadge status={order.status} />
                      <PaymentStatusBadge status={order.paymentStatus} />
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      {order.user.name} ({order.user.email}) · {dateFmt.format(new Date(order.createdAt))} ·{" "}
                      {PAYMENT_METHOD_LABELS[order.paymentMethod]}
                    </p>
                  </div>
                  <p className="font-display text-2xl font-bold">{formatINR(order.totalPaise)}</p>
                </div>

                <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-muted">Items</p>
                    <ul className="mt-1.5 space-y-1">
                      {order.items.map((item) => (
                        <li key={item.id} className="flex justify-between gap-2">
                          <span>
                            {item.productName} <span className="text-muted">×{item.quantity}</span>
                          </span>
                          <span className="font-semibold">{formatINR(item.unitPricePaise * item.quantity)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-muted">Ship to</p>
                    <p className="mt-1.5 font-semibold">{order.shippingAddress.fullName}</p>
                    <p className="text-muted">
                      {order.shippingAddress.line1}, {order.shippingAddress.city}, {order.shippingAddress.state} —{" "}
                      {order.shippingAddress.postalCode}
                    </p>
                    <p className="text-xs text-muted">+91 {order.shippingAddress.phone}</p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
                  <span className="text-xs text-muted">
                    {nextStatuses.length === 0
                      ? "Terminal status — no further transitions available."
                      : "Update order status:"}
                  </span>

                  <div className="flex flex-wrap gap-2">
                    {nextStatuses.map((next) => {
                      const isCancel = next === "CANCELLED";
                      return (
                        <Button
                          key={next}
                          size="sm"
                          variant={isCancel ? "danger" : "primary"}
                          loading={busyKey === `${order.id}:${next}`}
                          loadingText="Updating…"
                          onClick={() => transitionOrder(order.id, next)}
                        >
                          {isCancel ? "Cancel & restore stock" : `Mark ${ORDER_STATUS_LABELS[next]}`}
                        </Button>
                      );
                    })}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
