import { ok, route } from "@/lib/api";
import { listActiveCategories } from "@/lib/data/catalogue";

export const GET = route(async () => {
  const categories = await listActiveCategories();
  return ok({
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description,
      productCount: c._count.products,
    })),
  });
});
