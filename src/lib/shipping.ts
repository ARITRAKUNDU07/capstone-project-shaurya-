/**
 * Pure shipping rules (shared safely between server and client).
 * Free shipping across India on orders of ₹999 (99,900 paise) or above; ₹79 otherwise.
 */
export const FREE_SHIPPING_THRESHOLD_PAISE = 999 * 100;
export const STANDARD_SHIPPING_PAISE = 79 * 100;

export function computeShippingPaise(subtotalPaise: number): number {
  if (subtotalPaise <= 0) return 0;
  return subtotalPaise >= FREE_SHIPPING_THRESHOLD_PAISE ? 0 : STANDARD_SHIPPING_PAISE;
}
