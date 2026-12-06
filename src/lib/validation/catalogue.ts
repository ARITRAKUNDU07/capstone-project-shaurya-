import { z } from "zod";
import { rupeesToPaise } from "@/lib/money";

export const SORT_OPTIONS = ["featured", "price_asc", "price_desc", "name_asc"] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];

const optionalRupees = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : undefined))
  .refine((v) => v === undefined || rupeesToPaise(v) !== null, {
    error: "Enter a valid amount in ₹ (up to 2 decimal places)",
  })
  .transform((v) => (v === undefined ? undefined : (rupeesToPaise(v) ?? undefined)));

export const catalogueQuerySchema = z
  .object({
    q: z
      .string()
      .trim()
      .max(100, { error: "Search query must be at most 100 characters" })
      .optional()
      .transform((v) => (v && v.length > 0 ? v : undefined)),
    category: z
      .string()
      .trim()
      .max(80)
      .optional()
      .transform((v) => (v && v.length > 0 ? v : undefined)),
    minPrice: optionalRupees,
    maxPrice: optionalRupees,
    inStock: z
      .string()
      .optional()
      .transform((v) => v === "1" || v === "true"),
    sort: z
      .string()
      .optional()
      .transform((v): SortOption => (SORT_OPTIONS.includes(v as SortOption) ? (v as SortOption) : "featured")),
    page: z
      .string()
      .optional()
      .transform((v) => {
        const n = Number(v);
        return Number.isInteger(n) && n >= 1 ? n : 1;
      }),
    pageSize: z
      .string()
      .optional()
      .transform((v) => {
        const n = Number(v);
        if (!Number.isInteger(n) || n < 1) return 8;
        return Math.min(n, 48);
      }),
  })
  .refine(
    (d) => d.minPrice === undefined || d.maxPrice === undefined || d.minPrice <= d.maxPrice,
    {
      error: "Minimum price cannot be greater than maximum price",
      path: ["minPrice"],
    },
  );

export type CatalogueQuery = z.output<typeof catalogueQuerySchema>;
