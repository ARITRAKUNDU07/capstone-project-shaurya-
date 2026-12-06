import { z } from "zod";
import { rupeesToPaise } from "@/lib/money";

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90);
}

const slugRule = z
  .string()
  .trim()
  .min(2, { error: "Slug must be at least 2 characters" })
  .max(90, { error: "Slug must be at most 90 characters" })
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    error: "Slug may only contain lowercase letters, numbers, and single hyphens",
  });

const optionalImageUrl = z
  .string()
  .trim()
  .max(500, { error: "Image URL is too long" })
  .optional()
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine((v) => v === null || /^https?:\/\/.+/i.test(v), {
    error: "Image URL must start with http:// or https://",
  });

const rupeesField = z
  .string({ error: "Price in ₹ is required" })
  .trim()
  .refine((v) => {
    const p = rupeesToPaise(v);
    return p !== null && p > 0 && p <= 100_000_000;
  }, { error: "Enter a valid price greater than ₹0 (up to ₹10,00,000)" });

export const createProductSchema = z
  .object({
    name: z
      .string({ error: "Product name is required" })
      .trim()
      .min(2, { error: "Product name must be at least 2 characters" })
      .max(120, { error: "Product name is too long" }),
    slug: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : undefined)),
    description: z
      .string({ error: "Description is required" })
      .trim()
      .min(10, { error: "Description must be at least 10 characters" })
      .max(2000, { error: "Description is too long" }),
    priceRupees: rupeesField.optional(),
    pricePaise: z.number().int().positive().max(100_000_000).optional(),
    stock: z.coerce
      .number({ error: "Stock must be a number" })
      .int({ error: "Stock must be a whole number" })
      .min(0, { error: "Stock cannot be negative" })
      .max(100_000, { error: "Stock is too large" }),
    categoryId: z.string({ error: "Choose a category" }).trim().min(1, { error: "Choose a category" }),
    imageUrl: optionalImageUrl,
  })
  .superRefine((val, ctx) => {
    if (val.pricePaise === undefined && val.priceRupees === undefined) {
      ctx.addIssue({ code: "custom", path: ["priceRupees"], message: "Price in ₹ is required" });
    }
    const derivedSlug = val.slug ?? slugify(val.name);
    const slugCheck = slugRule.safeParse(derivedSlug);
    if (!slugCheck.success) {
      ctx.addIssue({
        code: "custom",
        path: ["slug"],
        message: slugCheck.error.issues[0]?.message ?? "Invalid slug",
      });
    }
  })
  .transform((val) => ({
    name: val.name,
    slug: val.slug ?? slugify(val.name),
    description: val.description,
    pricePaise: val.pricePaise ?? rupeesToPaise(val.priceRupees!)!,
    stock: val.stock,
    categoryId: val.categoryId,
    imageUrl: val.imageUrl ?? null,
  }));

export const updateProductSchema = z
  .object({
    name: z.string().trim().min(2, { error: "Product name must be at least 2 characters" }).max(120).optional(),
    slug: slugRule.optional(),
    description: z.string().trim().min(10, { error: "Description must be at least 10 characters" }).max(2000).optional(),
    priceRupees: rupeesField.optional(),
    pricePaise: z.number().int().positive().max(100_000_000).optional(),
    stock: z.coerce
      .number({ error: "Stock must be a number" })
      .int({ error: "Stock must be a whole number" })
      .min(0, { error: "Stock cannot be negative" })
      .max(100_000)
      .optional(),
    categoryId: z.string().trim().min(1).optional(),
    imageUrl: optionalImageUrl,
    archived: z.boolean().optional(),
  })
  .transform((val) => ({
    ...(val.name !== undefined ? { name: val.name } : {}),
    ...(val.slug !== undefined ? { slug: val.slug } : {}),
    ...(val.description !== undefined ? { description: val.description } : {}),
    ...(val.pricePaise !== undefined
      ? { pricePaise: val.pricePaise }
      : val.priceRupees !== undefined
        ? { pricePaise: rupeesToPaise(val.priceRupees)! }
        : {}),
    ...(val.stock !== undefined ? { stock: val.stock } : {}),
    ...(val.categoryId !== undefined ? { categoryId: val.categoryId } : {}),
    ...(val.imageUrl !== undefined ? { imageUrl: val.imageUrl } : {}),
    ...(val.archived !== undefined ? { archived: val.archived } : {}),
  }));

export const createCategorySchema = z
  .object({
    name: z
      .string({ error: "Category name is required" })
      .trim()
      .min(2, { error: "Category name must be at least 2 characters" })
      .max(80, { error: "Category name is too long" }),
    slug: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : undefined)),
    description: z
      .string()
      .trim()
      .max(300, { error: "Description is too long" })
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
  })
  .superRefine((val, ctx) => {
    const derivedSlug = val.slug ?? slugify(val.name);
    const slugCheck = slugRule.safeParse(derivedSlug);
    if (!slugCheck.success) {
      ctx.addIssue({
        code: "custom",
        path: ["slug"],
        message: slugCheck.error.issues[0]?.message ?? "Invalid slug",
      });
    }
  })
  .transform((val) => ({
    name: val.name,
    slug: val.slug ?? slugify(val.name),
    description: val.description ?? null,
  }));

export const updateCategorySchema = z.object({
  name: z.string().trim().min(2, { error: "Category name must be at least 2 characters" }).max(80).optional(),
  slug: slugRule.optional(),
  description: z
    .string()
    .trim()
    .max(300, { error: "Description is too long" })
    .optional()
    .nullable()
    .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null)),
});
