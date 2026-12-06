/**
 * Pure order status state machine & display metadata (no server/DB imports — safe in client & server).
 */
export const ORDER_STATUSES = ["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"] as const;
export type OrderStatusLiteral = (typeof ORDER_STATUSES)[number];

export const PAYMENT_METHODS = ["COD", "MOCK_CARD"] as const;
export type PaymentMethodLiteral = (typeof PAYMENT_METHODS)[number];

/**
 * Valid forward/cancel transitions for store administrators.
 * Terminal states (`DELIVERED`, `CANCELLED`) have no outgoing transitions.
 */
const ADMIN_TRANSITIONS: Record<OrderStatusLiteral, readonly OrderStatusLiteral[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

export function allowedAdminNextStatuses(from: OrderStatusLiteral): readonly OrderStatusLiteral[] {
  return ADMIN_TRANSITIONS[from] ?? [];
}

export function canAdminTransition(from: OrderStatusLiteral, to: OrderStatusLiteral): boolean {
  return ADMIN_TRANSITIONS[from]?.includes(to) ?? false;
}

/** Customers may only cancel an order while it is still PENDING. */
export function canUserCancel(status: OrderStatusLiteral): boolean {
  return status === "PENDING";
}

export const ORDER_STATUS_LABELS: Record<OrderStatusLiteral, string> = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethodLiteral, string> = {
  COD: "Cash on Delivery",
  MOCK_CARD: "Simulated Card (Test Mode)",
};
