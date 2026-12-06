import { z } from "zod";

/**
 * Note: Any `price` / `pricePaise` / `unitPricePaise` key sent by a client is stripped by `z.object`
 * and ignored. Cart and Order totals are always computed from PostgreSQL `Product.pricePaise`.
 */
export const addToCartSchema = z.object({
  productId: z.string({ error: "Product ID is required" }).trim().min(1, { error: "Product ID is required" }),
  quantity: z
    .number({ error: "Quantity must be a number" })
    .int({ error: "Quantity must be a whole number" })
    .min(1, { error: "Quantity must be at least 1" })
    .max(99, { error: "Quantity cannot exceed 99" })
    .default(1),
});

export const updateCartItemSchema = z.object({
  quantity: z
    .number({ error: "Quantity must be a number" })
    .int({ error: "Quantity must be a whole number" })
    .min(1, { error: "Quantity must be at least 1" })
    .max(99, { error: "Quantity cannot exceed 99" }),
});
