import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import type { CatalogueQuery, SortOption } from "@/lib/validation/catalogue";

export const productCardSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  pricePaise: true,
  stock: true,
  imageUrl: true,
  createdAt: true,
  category: {
    select: { id: true, name: true, slug: true },
  },
} as const;

export type CatalogueProduct = Prisma.ProductGetPayload<{ select: typeof productCardSelect }>;

function orderByFor(sort: SortOption): Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
    case "price_asc":
      return [{ pricePaise: "asc" }, { name: "asc" }];
    case "price_desc":
      return [{ pricePaise: "desc" }, { name: "asc" }];
    case "name_asc":
      return [{ name: "asc" }];
    case "featured":
    default:
      return [{ createdAt: "desc" }, { id: "asc" }];
  }
}

export async function listActiveCategories() {
  return db.category.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      _count: {
        select: { products: { where: { archivedAt: null } } },
      },
    },
  });
}

export async function listCatalogueProducts(query: CatalogueQuery) {
  const where: Prisma.ProductWhereInput = {
    archivedAt: null,
    ...(query.category ? { category: { slug: query.category } } : {}),
    ...(query.inStock ? { stock: { gt: 0 } } : {}),
    ...(query.minPrice !== undefined || query.maxPrice !== undefined
      ? {
          pricePaise: {
            ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
            ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
          },
        }
      : {}),
    ...(query.q
      ? {
          OR: [
            { name: { contains: query.q, mode: "insensitive" } },
            { description: { contains: query.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const totalCount = await db.product.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalCount / query.pageSize));
  const safePage = Math.min(query.page, totalPages);

  const products = await db.product.findMany({
    where,
    orderBy: orderByFor(query.sort),
    skip: (safePage - 1) * query.pageSize,
    take: query.pageSize,
    select: productCardSelect,
  });

  return {
    products,
    pagination: {
      page: safePage,
      pageSize: query.pageSize,
      totalCount,
      totalPages,
    },
  };
}

export async function getProductBySlug(slug: string): Promise<CatalogueProduct | null> {
  return db.product.findFirst({
    where: { slug, archivedAt: null },
    select: productCardSelect,
  });
}

export async function getRelatedProducts(categoryId: string, excludeProductId: string): Promise<CatalogueProduct[]> {
  return db.product.findMany({
    where: { categoryId, archivedAt: null, id: { not: excludeProductId } },
    orderBy: [{ stock: "desc" }, { createdAt: "desc" }],
    take: 4,
    select: productCardSelect,
  });
}
