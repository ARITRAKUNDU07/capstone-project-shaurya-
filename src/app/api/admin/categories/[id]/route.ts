import { db } from "@/lib/db";
import { ok, parseJson, route } from "@/lib/api";
import { requireRole } from "@/lib/auth/guards";
import { Errors, HttpError } from "@/lib/http-error";
import { updateCategorySchema } from "@/lib/validation/admin";

function isUniqueError(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: unknown }).code === "P2002";
}

export const PATCH = route<{ params: Promise<{ id: string }> }>(async (req, ctx) => {
  await requireRole("ADMIN");
  const { id } = await ctx.params;
  const input = await parseJson(req, updateCategorySchema);

  const existing = await db.category.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw Errors.notFound("Category");

  try {
    const category = await db.category.update({
      where: { id },
      data: input,
      include: { _count: { select: { products: true } } },
    });
    return ok({ category });
  } catch (err) {
    if (isUniqueError(err)) {
      throw new HttpError(409, "CATEGORY_EXISTS", "Another category already uses this name or slug.");
    }
    throw err;
  }
});

export const DELETE = route<{ params: Promise<{ id: string }> }>(async (_req, ctx) => {
  await requireRole("ADMIN");
  const { id } = await ctx.params;

  const existing = await db.category.findUnique({
    where: { id },
    include: { _count: { select: { products: true } } },
  });
  if (!existing) throw Errors.notFound("Category");

  if (existing._count.products > 0) {
    throw Errors.conflict(
      "CATEGORY_IN_USE",
      `Cannot delete "${existing.name}" because ${existing._count.products} product(s) belong to it. Reassign those products first.`,
    );
  }

  await db.category.delete({ where: { id } });
  return ok({ deleted: true });
});
