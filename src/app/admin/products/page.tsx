import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireRolePage } from "@/lib/auth/guards";
import { ProductsManager } from "@/components/admin/products-manager";

export const metadata: Metadata = { title: "Manage Products · Admin" };

export default async function AdminProductsPage() {
  await requireRolePage("ADMIN", "/admin/products");

  const [products, categories] = await Promise.all([
    db.product.findMany({
      orderBy: [{ archivedAt: "asc" }, { createdAt: "desc" }],
      include: {
        category: { select: { id: true, name: true, slug: true } },
        _count: { select: { orderItems: true } },
      },
    }),
    db.category.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, slug: true },
    }),
  ]);

  const serialised = products.map((p) => ({
    ...p,
    archivedAt: p.archivedAt ? p.archivedAt.toISOString() : null,
  }));

  return <ProductsManager initialProducts={serialised} categories={categories} />;
}
