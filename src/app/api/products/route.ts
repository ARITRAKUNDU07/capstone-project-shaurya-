import { ok, parseWith, route } from "@/lib/api";
import { catalogueQuerySchema } from "@/lib/validation/catalogue";
import { listCatalogueProducts } from "@/lib/data/catalogue";

export const GET = route(async (req) => {
  const sp = req.nextUrl.searchParams;
  const query = parseWith(catalogueQuerySchema, {
    q: sp.get("q") ?? undefined,
    category: sp.get("category") ?? undefined,
    minPrice: sp.get("minPrice") ?? undefined,
    maxPrice: sp.get("maxPrice") ?? undefined,
    inStock: sp.get("inStock") ?? undefined,
    sort: sp.get("sort") ?? undefined,
    page: sp.get("page") ?? undefined,
    pageSize: sp.get("pageSize") ?? undefined,
  });

  const result = await listCatalogueProducts(query);
  return ok(result);
});
