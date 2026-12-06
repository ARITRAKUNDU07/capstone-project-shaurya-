import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ok, parseJson, route } from "@/lib/api";
import { requireRole } from "@/lib/auth/guards";
import { HttpError } from "@/lib/http-error";
import { createCategorySchema } from "@/lib/validation/admin";

function isUniqueError(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: unknown }).code === "P2002";
}

export const GET = route(async () => {
  await requireRole("ADMIN");
  const categories = await db.category.findMany({
    orderBy: { name: "asc" },
    include: {
      _count: { select: { products: true } },
    },
  });
  return ok({ categories });
});

export const POST = route(async (req) => {
  await requireRole("ADMIN");
  const input = await parseJson(req, createCategorySchema);

  try {
    const category = await db.category.create({
      data: input,
      include: { _count: { select: { products: true } } },
    });
    return NextResponse.json({ data: { category } }, { status: 201 });
  } catch (err) {
    if (isUniqueError(err)) {
      throw new HttpError(409, "CATEGORY_EXISTS", "A category with this name or slug already exists.", {
        fieldErrors: { name: ["A category with this name or slug already exists."] },
      });
    }
    throw err;
  }
});
