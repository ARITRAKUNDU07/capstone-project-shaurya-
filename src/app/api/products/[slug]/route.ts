import { ok, route } from "@/lib/api";
import { Errors } from "@/lib/http-error";
import { getProductBySlug } from "@/lib/data/catalogue";

export const GET = route<{ params: Promise<{ slug: string }> }>(async (_req, ctx) => {
  const { slug } = await ctx.params;
  const product = await getProductBySlug(slug);
  if (!product) {
    throw Errors.notFound("Product");
  }
  return ok({ product });
});
