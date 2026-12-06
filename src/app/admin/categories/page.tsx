import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireRolePage } from "@/lib/auth/guards";
import { CategoriesManager } from "@/components/admin/categories-manager";

export const metadata: Metadata = { title: "Manage Categories · Admin" };

export default async function AdminCategoriesPage() {
  await requireRolePage("ADMIN", "/admin/categories");

  const categories = await db.category.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { products: true } } },
  });

  return <CategoriesManager initialCategories={categories} />;
}
