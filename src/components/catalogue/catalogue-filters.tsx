"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { catalogueQuerySchema, type SortOption } from "@/lib/validation/catalogue";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

type Props = {
  initial: {
    q: string;
    category: string;
    minPrice: string;
    maxPrice: string;
    inStock: boolean;
    sort: SortOption;
  };
};

export function CatalogueFilters({ initial }: Props) {
  const router = useRouter();
  const [q, setQ] = useState(initial.q);
  const [minPrice, setMinPrice] = useState(initial.minPrice);
  const [maxPrice, setMaxPrice] = useState(initial.maxPrice);
  const [inStock, setInStock] = useState(initial.inStock);
  const [sort, setSort] = useState<SortOption>(initial.sort);
  const [error, setError] = useState<string | null>(null);

  const hasActiveFilters = Boolean(
    initial.q || initial.category || initial.minPrice || initial.maxPrice || initial.inStock || initial.sort !== "featured",
  );

  function applyFilters(nextSort = sort, nextInStock = inStock) {
    const check = catalogueQuerySchema.safeParse({
      q,
      category: initial.category || undefined,
      minPrice,
      maxPrice,
      inStock: nextInStock ? "1" : undefined,
      sort: nextSort,
    });
    if (!check.success) {
      setError(check.error.issues[0]?.message ?? "Check your filter values.");
      return;
    }
    setError(null);

    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (initial.category) params.set("category", initial.category);
    if (minPrice.trim()) params.set("minPrice", minPrice.trim());
    if (maxPrice.trim()) params.set("maxPrice", maxPrice.trim());
    if (nextInStock) params.set("inStock", "1");
    if (nextSort !== "featured") params.set("sort", nextSort);

    const qs = params.toString();
    router.push(qs ? `/?${qs}` : "/");
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    applyFilters();
  }

  return (
    <form
      onSubmit={onSubmit}
      aria-label="Search and filter products"
      className="rounded-2xl border border-line bg-card p-4 sm:p-5"
    >
      {error ? (
        <div className="mb-4">
          <Alert tone="error">{error}</Alert>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
        <div className="sm:col-span-2 lg:col-span-4">
          <label htmlFor="filter-q" className="mb-1 block text-xs font-bold uppercase tracking-wider text-muted">
            Search products
          </label>
          <input
            id="filter-q"
            name="q"
            type="search"
            placeholder="Headphones, skillet, habits…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="block min-h-10 w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
          />
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="filter-min" className="mb-1 block text-xs font-bold uppercase tracking-wider text-muted">
            Min price (₹)
          </label>
          <input
            id="filter-min"
            name="minPrice"
            inputMode="numeric"
            placeholder="0"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            className="block min-h-10 w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
          />
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="filter-max" className="mb-1 block text-xs font-bold uppercase tracking-wider text-muted">
            Max price (₹)
          </label>
          <input
            id="filter-max"
            name="maxPrice"
            inputMode="numeric"
            placeholder="5000"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            className="block min-h-10 w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
          />
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="filter-sort" className="mb-1 block text-xs font-bold uppercase tracking-wider text-muted">
            Sort by
          </label>
          <select
            id="filter-sort"
            name="sort"
            value={sort}
            onChange={(e) => {
              const next = e.target.value as SortOption;
              setSort(next);
              applyFilters(next, inStock);
            }}
            className="block min-h-10 w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
          >
            <option value="featured">Featured</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="name_asc">Name: A to Z</option>
          </select>
        </div>

        <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-2">
          <Button type="submit" size="md" className="min-h-10 flex-1">
            Apply
          </Button>
          {hasActiveFilters ? (
            <Link
              href="/"
              onClick={() => {
                setQ("");
                setMinPrice("");
                setMaxPrice("");
                setInStock(false);
                setSort("featured");
                setError(null);
              }}
              className="inline-flex min-h-10 items-center rounded-lg border border-line bg-paper px-3 text-sm font-semibold text-muted hover:text-ink"
            >
              Reset
            </Link>
          ) : null}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line/60 pt-3">
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={inStock}
            onChange={(e) => {
              const next = e.target.checked;
              setInStock(next);
              applyFilters(sort, next);
            }}
            className="h-4 w-4 rounded border-line accent-brand"
          />
          In-stock items only
        </label>
        <p className="text-xs text-muted">Free delivery across India on orders ₹999+</p>
      </div>
    </form>
  );
}
