import { z } from "zod";

/**
 * Shared by the browser (instant feedback) AND the API routes (the real enforcement).
 * Unknown keys such as `role` are stripped by z.object, so clients can never choose a role.
 */
const email = z
  .string({ error: "Email is required" })
  .trim()
  .min(1, { error: "Email is required" })
  .toLowerCase()
  .pipe(z.email({ error: "Enter a valid email address" }))
  .pipe(z.string().max(254, { error: "Email is too long" }));

const name = z
  .string({ error: "Name is required" })
  .trim()
  .min(2, { error: "Name must be at least 2 characters" })
  .max(80, { error: "Name must be at most 80 characters" })
  .transform((s) => s.replace(/\s+/g, " "));

/** bcrypt only uses the first 72 bytes, so longer passwords are rejected rather than truncated. */
export const passwordRule = z
  .string({ error: "Password is required" })
  .min(8, { error: "Password must be at least 8 characters" })
  .refine((p) => new TextEncoder().encode(p).length <= 72, { error: "Password must be at most 72 bytes" })
  .regex(/[A-Za-z]/, { error: "Password must include a letter" })
  .regex(/\d/, { error: "Password must include a number" });

export const registerSchema = z
  .object({
    name,
    email,
    password: passwordRule,
    confirmPassword: z.string({ error: "Please confirm your password" }).min(1, { error: "Please confirm your password" }),
  })
  .refine((d) => d.password === d.confirmPassword, {
    error: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const loginSchema = z.object({
  email,
  // No strength rules at login: we must not leak the password policy or reject legacy passwords.
  password: z.string({ error: "Password is required" }).min(1, { error: "Password is required" }).max(1024),
});

export type RegisterInput = z.input<typeof registerSchema>;
export type LoginInput = z.input<typeof loginSchema>;
