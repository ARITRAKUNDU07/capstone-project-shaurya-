import Link from "next/link";
import { catalogueQuerySchema } from "@/lib/validation/catalogue";
import { diagnoseDatabaseIssue } from "@/lib/db";
import { listActiveCategories, listCatalogueProducts } from "@/lib/data/catalogue";
import { CatalogueFilters } from "@/components/catalogue/catalogue-filters";
import { ProductCard } from "@/components/catalogue/product-card";
import { AddToCartControl } from "@/components/cart/add-to-cart-control";
import { Pagination } from "@/components/catalogue/pagination";
import { Alert } from "@/components/ui/alert";
import { buttonClasses } from "@/components/ui/button";

export const dynamic = "force-dynamic";

type RawSearchParams = Record<string, string | string[] | undefined>;

function firstParam(val: string | string[] | undefined): string | undefined {
  return Array.isArray(val) ? val[0] : val;
}

function buildCategoryHref(raw: Record<string, string | undefined>, slug?: string): string {
  const sp = new URLSearchParams();
  if (raw.q) sp.set("q", raw.q);
  if (slug) sp.set("category", slug);
  if (raw.minPrice) sp.set("minPrice", raw.minPrice);
  if (raw.maxPrice) sp.set("maxPrice", raw.maxPrice);
  if (raw.inStock) sp.set("inStock", raw.inStock);
  if (raw.sort && raw.sort !== "featured") sp.set("sort", raw.sort);
  const qs = sp.toString();
  return qs ? `/?${qs}` : "/";
}

export default async function HomePage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const sp = await searchParams;
  const raw = {
    q: firstParam(sp.q),
    category: firstParam(sp.category),
    minPrice: firstParam(sp.minPrice),
    maxPrice: firstParam(sp.maxPrice),
    inStock: firstParam(sp.inStock),
    sort: firstParam(sp.sort),
    page: firstParam(sp.page),
  };

  const parsed = catalogueQuerySchema.safeParse(raw);
  const queryError = parsed.success ? null : (parsed.error.issues[0]?.message ?? "Invalid filter parameters.");
  const effectiveQuery = parsed.success
    ? parsed.data
    : catalogueQuerySchema.parse({ category: raw.category, sort: raw.sort });

  let categories;
  let result;
  try {
    [categories, result] = await Promise.all([
      listActiveCategories(),
      listCatalogueProducts(effectiveQuery),
    ]);
  } catch (err) {
    const dbIssue = diagnoseDatabaseIssue(err);
    if (dbIssue) {
      return (
        <main className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
          <section className="rounded-3xl border border-warn/40 bg-card p-6 shadow-sm sm:p-8">
            <p className="inline-block rounded-full bg-warn-soft px-3 py-1 text-xs font-bold uppercase tracking-widest text-warn">
              Deployment setup required · {dbIssue.code}
            </p>
            <h1 className="mt-4 font-display text-2xl font-bold sm:text-3xl">{dbIssue.title}</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">{dbIssue.detail}</p>
            <ol className="mt-5 list-decimal space-y-2 pl-5 text-sm text-ink">
              <li>
                Create a free cloud PostgreSQL database on <strong>Neon</strong> (<code>neon.tech</code>) or{" "}
                <strong>Supabase</strong> (<code>supabase.com</code>) and copy its connection URI.
              </li>
              <li>
                In <strong>Netlify → Site configuration → Environment variables</strong>, set{" "}
                <code>DATABASE_URL</code> (your cloud Postgres URI) and <code>JWT_SECRET</code> (32+ random characters).
              </li>
              <li>
                Click <strong>Deploys → Trigger deploy → Deploy site</strong> so Netlify injects the variables, applies Prisma migrations, and seeds the 20 demo products.
              </li>
            </ol>
          </section>
        </main>
      );
    }
    throw err;
  }

  const totalAllProducts = categories.reduce((sum, c) => sum + c._count.products, 0);
  const activeCategory = categories.find((c) => c.slug === effectiveQuery.category);
  const filterKey = JSON.stringify(raw);

  const rangeStart =
    result.pagination.totalCount === 0
      ? 0
      : (result.pagination.page - 1) * result.pagination.pageSize + 1;
  const rangeEnd = Math.min(
    result.pagination.page * result.pagination.pageSize,
    result.pagination.totalCount,
  );

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      {/* Editorial Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-line bg-gradient-to-br from-brand-soft via-card to-amber-50/70 p-6 sm:p-10">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-widest text-brand">
            Curated Indian Storefront · Cash on Delivery Available
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold leading-tight sm:text-5xl">
            {activeCategory ? activeCategory.name : "Everyday things, picked well."}
          </h1>
          <p className="mt-3 text-sm text-muted sm:text-base">
            {activeCategory?.description ??
              "Durable electronics, honest apparel, cast-iron kitchenware, timeless books and home training gear—priced transparently in ₹ INR."}
          </p>
        </div>
      </section>

      {/* Category Pills */}
      <nav aria-label="Product categories" className="mt-6 flex gap-2 overflow-x-auto pb-1">
        <Link
          href={buildCategoryHref(raw, undefined)}
          aria-current={!effectiveQuery.category ? "page" : undefined}
          className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors ${
            !effectiveQuery.category
              ? "border-brand bg-brand text-white"
              : "border-line bg-card text-ink hover:bg-brand-soft"
          }`}
        >
          All
          <span className={!effectiveQuery.category ? "text-white/85" : "text-muted"}>({totalAllProducts})</span>
        </Link>

        {categories.map((cat) => {
          const selected = effectiveQuery.category === cat.slug;
          return (
            <Link
              key={cat.id}
              href={buildCategoryHref(raw, cat.slug)}
              aria-current={selected ? "page" : undefined}
              className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors ${
                selected
                  ? "border-brand bg-brand text-white"
                  : "border-line bg-card text-ink hover:bg-brand-soft"
              }`}
            >
              {cat.name}
              <span className={selected ? "text-white/85" : "text-muted"}>({cat._count.products})</span>
            </Link>
          );
        })}
      </nav>

      {/* Search, Price Filter & Sort */}
      <div className="mt-5">
        <CatalogueFilters
          key={filterKey}
          initial={{
            q: raw.q ?? "",
            category: effectiveQuery.category ?? "",
            minPrice: raw.minPrice ?? "",
            maxPrice: raw.maxPrice ?? "",
            inStock: effectiveQuery.inStock,
            sort: effectiveQuery.sort,
          }}
        />
      </div>

      {queryError ? (
        <div className="mt-5">
          <Alert tone="error">{queryError} Showing unfiltered price results instead.</Alert>
        </div>
      ) : null}

      {/* Result Count Bar */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <p data-testid="catalogue-summary">
          {result.pagination.totalCount === 0
            ? "0 products found"
            : `Showing ${rangeStart}–${rangeEnd} of ${result.pagination.totalCount} products`}
        </p>
        {effectiveQuery.q ? (
          <p>
            Matching <span className="font-semibold text-ink">&ldquo;{effectiveQuery.q}&rdquo;</span>
          </p>
        ) : null}
      </div>

      {/* Product Grid or Empty State */}
      {result.products.length === 0 ? (
        <section className="mt-6 rounded-2xl border border-dashed border-line bg-card px-6 py-14 text-center">
          <h2 className="font-display text-2xl font-bold">No matching products</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            We could not find any items matching your current search or price range. Try broadening your filters or browsing all categories.
          </p>
          <div className="mt-6">
            <Link href="/" className={buttonClasses("primary", "md")}>
              Clear all filters
            </Link>
          </div>
        </section>
      ) : (
        <section aria-label="Products" className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {result.products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              action={
                <AddToCartControl
                  productId={product.id}
                  productName={product.name}
                  productSlug={product.slug}
                  stock={product.stock}
                  mode="compact"
                />
              }
            />
          ))}
        </section>
      )}

      <Pagination page={result.pagination.page} totalPages={result.pagination.totalPages} baseParams={raw} />
    </main>
  );
}
