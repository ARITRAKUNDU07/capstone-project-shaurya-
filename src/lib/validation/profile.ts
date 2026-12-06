import { z } from "zod";

export const updateProfileSchema = z.object({
  name: z
    .string({ error: "Name is required" })
    .trim()
    .min(2, { error: "Name must be at least 2 characters" })
    .max(80, { error: "Name must be at most 80 characters" })
    .transform((s) => s.replace(/\s+/g, " ")),
});

export const addressSchema = z.object({
  fullName: z
    .string({ error: "Recipient name is required" })
    .trim()
    .min(2, { error: "Recipient name must be at least 2 characters" })
    .max(80, { error: "Recipient name must be at most 80 characters" }),
  phone: z
    .string({ error: "Phone number is required" })
    .trim()
    .regex(/^[6-9]\d{9}$/, { error: "Enter a valid 10-digit Indian mobile number" }),
  line1: z
    .string({ error: "Address line 1 is required" })
    .trim()
    .min(5, { error: "Address line 1 must be at least 5 characters" })
    .max(160, { error: "Address line 1 is too long" }),
  line2: z
    .string()
    .trim()
    .max(160, { error: "Address line 2 is too long" })
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  city: z
    .string({ error: "City is required" })
    .trim()
    .min(2, { error: "City must be at least 2 characters" })
    .max(80, { error: "City is too long" }),
  state: z
    .string({ error: "State is required" })
    .trim()
    .min(2, { error: "State must be at least 2 characters" })
    .max(80, { error: "State is too long" }),
  postalCode: z
    .string({ error: "PIN code is required" })
    .trim()
    .regex(/^[1-9]\d{5}$/, { error: "Enter a valid 6-digit Indian PIN code" }),
  country: z.string().trim().min(2).max(60).default("India"),
});

export type UpdateProfileInput = z.input<typeof updateProfileSchema>;
export type AddressInput = z.input<typeof addressSchema>;
