import { db } from "@/lib/db";
import { ok, parseJson, route } from "@/lib/api";
import { requireRole } from "@/lib/auth/guards";
import { Errors, HttpError } from "@/lib/http-error";
import { updateProductSchema } from "@/lib/validation/admin";

function isUniqueError(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: unknown }).code === "P2002";
}

export const PATCH = route<{ params: Promise<{ id: string }> }>(async (req, ctx) => {
  await requireRole("ADMIN");
  const { id } = await ctx.params;
  const input = await parseJson(req, updateProductSchema);

  const existing = await db.product.findUnique({ where: { id }, select: { id: true, archivedAt: true } });
  if (!existing) {
    throw Errors.notFound("Product");
  }

  if (input.categoryId) {
    const cat = await db.category.findUnique({ where: { id: input.categoryId }, select: { id: true } });
    if (!cat) throw Errors.badRequest("INVALID_CATEGORY", "Selected category does not exist.");
  }

  const { archived, ...fields } = input;
  const archiveUpdate =
    archived === undefined
      ? {}
      : archived
        ? { archivedAt: existing.archivedAt ?? new Date() }
        : { archivedAt: null };

  try {
    const product = await db.product.update({
      where: { id },
      data: { ...fields, ...archiveUpdate },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        _count: { select: { orderItems: true } },
      },
    });
    return ok({ product });
  } catch (err) {
    if (isUniqueError(err)) {
      throw new HttpError(409, "SLUG_TAKEN", "A product with this URL slug already exists.", {
        fieldErrors: { slug: ["This URL slug is already in use."] },
      });
    }
    throw err;
  }
});
