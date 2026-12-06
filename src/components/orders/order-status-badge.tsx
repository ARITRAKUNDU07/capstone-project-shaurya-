import { ORDER_STATUS_LABELS, type OrderStatusLiteral } from "@/lib/orders/transitions";

const statusStyles: Record<OrderStatusLiteral, string> = {
  PENDING: "bg-warn-soft text-warn border-warn/25",
  CONFIRMED: "bg-brand-soft text-brand border-brand/25",
  SHIPPED: "bg-amber-100 text-amber-900 border-amber-300",
  DELIVERED: "bg-leaf-soft text-leaf border-leaf/25",
  CANCELLED: "bg-danger-soft text-danger border-danger/25",
};

export function OrderStatusBadge({ status }: { status: OrderStatusLiteral }) {
  return (
    <span
      data-testid="order-status-badge"
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider ${statusStyles[status]}`}
    >
      {ORDER_STATUS_LABELS[status]}
    </span>
  );
}

export function PaymentStatusBadge({ status }: { status: "PENDING" | "PAID" | "REFUNDED" }) {
  const styles = {
    PENDING: "bg-paper text-muted border-line",
    PAID: "bg-leaf-soft text-leaf border-leaf/25",
    REFUNDED: "bg-brand-soft text-brand border-brand/25",
  }[status];

  const labels = {
    PENDING: "Payment due on delivery",
    PAID: "Paid (Simulated)",
    REFUNDED: "Refunded (Simulated)",
  }[status];

  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles}`}>
      {labels}
    </span>
  );
}
