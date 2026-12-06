import { z } from "zod";
import { addressSchema } from "@/lib/validation/profile";
import { ORDER_STATUSES, PAYMENT_METHODS } from "@/lib/orders/transitions";

/**
 * Checkout payload validation.
 * - Never accepts or stores card numbers, CVVs, or PINs (payments are simulated only).
 * - Never accepts client-supplied prices or totals (server recalculates everything from DB).
 * - Requires an `idempotencyKey` to prevent duplicate orders on double-click or network retry.
 */
export const checkoutSchema = z
  .object({
    addressMode: z.enum(["saved", "new"]),
    savedAddressId: z.string().trim().optional(),
    address: addressSchema.optional(),
    saveAddress: z.boolean().optional().default(false),
    paymentMethod: z.enum(PAYMENT_METHODS, { error: "Choose a payment method" }),
    idempotencyKey: z
      .string({ error: "Idempotency key is required" })
      .trim()
      .min(8, { error: "Invalid idempotency key" })
      .max(128, { error: "Invalid idempotency key" }),
  })
  .superRefine((val, ctx) => {
    if (val.addressMode === "saved") {
      if (!val.savedAddressId) {
        ctx.addIssue({
          code: "custom",
          path: ["savedAddressId"],
          message: "Select one of your saved shipping addresses",
        });
      }
    } else if (!val.address) {
      ctx.addIssue({
        code: "custom",
        path: ["address"],
        message: "Enter your shipping address",
      });
    }
  });

export const adminOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES, { error: "Choose a valid order status" }),
});

export type CheckoutInput = z.output<typeof checkoutSchema>;
