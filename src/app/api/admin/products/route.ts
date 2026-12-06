import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ok, parseJson, route } from "@/lib/api";
import { requireRole } from "@/lib/auth/guards";
import { Errors, HttpError } from "@/lib/http-error";
import { createProductSchema } from "@/lib/validation/admin";

function isUniqueError(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: unknown }).code === "P2002";
}

export const GET = route(async (req) => {
  await requireRole("ADMIN");
  const status = req.nextUrl.searchParams.get("status") ?? "all";
  const q = req.nextUrl.searchParams.get("q")?.trim();

  const products = await db.product.findMany({
    where: {
      ...(status === "active" ? { archivedAt: null } : status === "archived" ? { archivedAt: { not: null } } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { slug: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: [{ archivedAt: "asc" }, { createdAt: "desc" }],
    include: {
      category: { select: { id: true, name: true, slug: true } },
      _count: { select: { orderItems: true } },
    },
  });

  return ok({ products });
});

export const POST = route(async (req) => {
  await requireRole("ADMIN");
  const input = await parseJson(req, createProductSchema);

  const category = await db.category.findUnique({ where: { id: input.categoryId }, select: { id: true } });
  if (!category) {
    throw Errors.badRequest("INVALID_CATEGORY", "Selected category does not exist.");
  }

  try {
    const product = await db.product.create({
      data: input,
      include: {
        category: { select: { id: true, name: true, slug: true } },
        _count: { select: { orderItems: true } },
      },
    });
    return NextResponse.json({ data: { product } }, { status: 201 });
  } catch (err) {
    if (isUniqueError(err)) {
      throw new HttpError(409, "SLUG_TAKEN", "A product with this URL slug already exists.", {
        fieldErrors: { slug: ["This URL slug is already in use. Choose a unique slug."] },
      });
    }
    throw err;
  }
});
