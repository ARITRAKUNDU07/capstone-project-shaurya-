"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { createProductSchema, slugify } from "@/lib/validation/admin";
import { formatINR } from "@/lib/money";
import { apiRequest, firstErrors } from "@/lib/client/api-client";
import { StockBadge } from "@/components/catalogue/stock-badge";
import { Field } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

export type AdminProductRow = {
  id: string;
  name: string;
  slug: string;
  description: string;
  pricePaise: number;
  stock: number;
  imageUrl: string | null;
  categoryId: string;
  archivedAt: string | null;
  category: { id: string; name: string; slug: string };
  _count: { orderItems: number };
};

export type AdminCategoryOption = {
  id: string;
  name: string;
  slug: string;
};

type FormValues = {
  name: string;
  slug: string;
  categoryId: string;
  priceRupees: string;
  stock: string;
  imageUrl: string;
  description: string;
};

function blankForm(defaultCategoryId: string): FormValues {
  return {
    name: "",
    slug: "",
    categoryId: defaultCategoryId,
    priceRupees: "",
    stock: "10",
    imageUrl: "",
    description: "",
  };
}

export function ProductsManager({
  initialProducts,
  categories,
}: {
  initialProducts: AdminProductRow[];
  categories: AdminCategoryOption[];
}) {
  const router = useRouter();
  const [products, setProducts] = useState<AdminProductRow[]>(initialProducts);
  const [filter, setFilter] = useState<"all" | "active" | "archived">("all");
  const [search, setSearch] = useState("");

  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormValues>(() => blankForm(categories[0]?.id ?? ""));
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [archivingId, setArchivingId] = useState<string | null>(null);

  function startCreate() {
    setEditingId(null);
    setForm(blankForm(categories[0]?.id ?? ""));
    setFieldErrors({});
    setBanner(null);
    setCreating(true);
  }

  function startEdit(p: AdminProductRow) {
    setCreating(false);
    setEditingId(p.id);
    setForm({
      name: p.name,
      slug: p.slug,
      categoryId: p.categoryId,
      priceRupees: String(p.pricePaise / 100),
      stock: String(p.stock),
      imageUrl: p.imageUrl ?? "",
      description: p.description,
    });
    setFieldErrors({});
    setBanner(null);
  }

  function cancelForm() {
    setCreating(false);
    setEditingId(null);
    setFieldErrors({});
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setBanner(null);

    const parsed = createProductSchema.safeParse({
      name: form.name,
      slug: form.slug || slugify(form.name),
      categoryId: form.categoryId,
      priceRupees: form.priceRupees,
      stock: form.stock,
      imageUrl: form.imageUrl,
      description: form.description,
    });

    if (!parsed.success) {
      setFieldErrors(firstErrors(z.flattenError(parsed.error).fieldErrors));
      return;
    }
    setFieldErrors({});
    setSaving(true);

    if (editingId) {
      const res = await apiRequest<{ product: AdminProductRow }>(`/api/admin/products/${editingId}`, {
        method: "PATCH",
        body: {
          name: form.name,
          slug: form.slug || slugify(form.name),
          categoryId: form.categoryId,
          priceRupees: form.priceRupees,
          stock: Number(form.stock),
          imageUrl: form.imageUrl || null,
          description: form.description,
        },
      });
      setSaving(false);
      if (!res.ok) {
        setFieldErrors(firstErrors(res.error.fieldErrors));
        setBanner({ tone: "error", text: res.error.message });
        return;
      }
      setProducts((prev) => prev.map((item) => (item.id === editingId ? res.data.product : item)));
      setEditingId(null);
      setBanner({ tone: "success", text: `Updated "${res.data.product.name}".` });
      router.refresh();
      return;
    }

    const res = await apiRequest<{ product: AdminProductRow }>("/api/admin/products", {
      method: "POST",
      body: {
        name: form.name,
        slug: form.slug || slugify(form.name),
        categoryId: form.categoryId,
        priceRupees: form.priceRupees,
        stock: Number(form.stock),
        imageUrl: form.imageUrl || null,
        description: form.description,
      },
    });
    setSaving(false);
    if (!res.ok) {
      setFieldErrors(firstErrors(res.error.fieldErrors));
      setBanner({ tone: "error", text: res.error.message });
      return;
    }
    setProducts((prev) => [res.data.product, ...prev]);
    setCreating(false);
    setBanner({ tone: "success", text: `Created "${res.data.product.name}".` });
    router.refresh();
  }

  async function toggleArchive(product: AdminProductRow) {
    if (archivingId) return;
    setBanner(null);
    setArchivingId(product.id);
    const nextArchived = product.archivedAt === null;
    const res = await apiRequest<{ product: AdminProductRow }>(`/api/admin/products/${product.id}`, {
      method: "PATCH",
      body: { archived: nextArchived },
    });
    setArchivingId(null);
    if (!res.ok) {
      setBanner({ tone: "error", text: res.error.message });
      return;
    }
    setProducts((prev) => prev.map((p) => (p.id === product.id ? res.data.product : p)));
    setBanner({
      tone: "success",
      text: nextArchived
        ? `Archived "${product.name}" (hidden from storefront).`
        : `Restored "${product.name}" to the storefront.`,
    });
    router.refresh();
  }

  const filtered = products.filter((p) => {
    if (filter === "active" && p.archivedAt !== null) return false;
    if (filter === "archived" && p.archivedAt === null) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return p.name.toLowerCase().includes(q) || p.slug.toLowerCase().includes(q) || p.category.name.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Products</h1>
          <p className="mt-1 text-sm text-muted">Create, update prices &amp; inventory, or archive products.</p>
        </div>
        {!creating && !editingId ? (
          <Button onClick={startCreate}>+ New product</Button>
        ) : null}
      </div>

      {banner ? <Alert tone={banner.tone}>{banner.text}</Alert> : null}

      {/* Create / Edit Form */}
      {creating || editingId ? (
        <form
          onSubmit={onSubmit}
          noValidate
          className="space-y-4 rounded-3xl border border-brand/40 bg-card p-6 shadow-sm"
          aria-label={editingId ? "Edit product" : "Create product"}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold">
              {editingId ? "Edit product" : "Add new product"}
            </h2>
            <Button type="button" variant="ghost" size="sm" onClick={cancelForm}>
              Cancel
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Product name"
              name="name"
              value={form.name}
              onChange={(e) => {
                const name = e.target.value;
                setForm((v) => ({
                  ...v,
                  name,
                  slug: !editingId && (!v.slug || v.slug === slugify(v.name)) ? slugify(name) : v.slug,
                }));
              }}
              error={fieldErrors.name}
              required
            />
            <Field
              label="URL slug"
              name="slug"
              value={form.slug}
              onChange={(e) => setForm((v) => ({ ...v, slug: e.target.value }))}
              error={fieldErrors.slug}
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="prod-category" className="mb-1.5 block text-sm font-semibold">
                Category
              </label>
              <select
                id="prod-category"
                name="categoryId"
                value={form.categoryId}
                onChange={(e) => setForm((v) => ({ ...v, categoryId: e.target.value }))}
                className="block min-h-11 w-full rounded-lg border border-line bg-card px-3 py-2 text-base text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {fieldErrors.categoryId ? (
                <p className="mt-1.5 text-sm font-medium text-danger">{fieldErrors.categoryId}</p>
              ) : null}
            </div>

            <Field
              label="Price (₹ INR)"
              name="priceRupees"
              inputMode="decimal"
              placeholder="1299"
              value={form.priceRupees}
              onChange={(e) => setForm((v) => ({ ...v, priceRupees: e.target.value }))}
              error={fieldErrors.priceRupees}
              required
            />

            <Field
              label="Stock quantity"
              name="stock"
              type="number"
              min={0}
              value={form.stock}
              onChange={(e) => setForm((v) => ({ ...v, stock: e.target.value }))}
              error={fieldErrors.stock}
              required
            />
          </div>

          <Field
            label="Image URL (optional)"
            name="imageUrl"
            placeholder="https://example.com/product.jpg"
            value={form.imageUrl}
            onChange={(e) => setForm((v) => ({ ...v, imageUrl: e.target.value }))}
            error={fieldErrors.imageUrl}
          />

          <div>
            <label htmlFor="prod-description" className="mb-1.5 block text-sm font-semibold">
              Description
            </label>
            <textarea
              id="prod-description"
              name="description"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((v) => ({ ...v, description: e.target.value }))}
              aria-invalid={fieldErrors.description ? true : undefined}
              className={`block w-full rounded-lg border bg-card px-3 py-2 text-base text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30 ${
                fieldErrors.description ? "border-danger" : "border-line"
              }`}
              required
            />
            {fieldErrors.description ? (
              <p className="mt-1.5 text-sm font-medium text-danger">{fieldErrors.description}</p>
            ) : null}
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={cancelForm}>
              Cancel
            </Button>
            <Button type="submit" loading={saving} loadingText="Saving…">
              {editingId ? "Save changes" : "Create product"}
            </Button>
          </div>
        </form>
      ) : null}

      {/* Filter & Search Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-card p-4">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter products by status">
          {(["all", "active", "archived"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold uppercase tracking-wider ${
                filter === tab ? "bg-brand text-white" : "bg-paper text-muted hover:text-ink"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-64">
          <label htmlFor="admin-prod-search" className="sr-only">
            Filter products by name
          </label>
          <input
            id="admin-prod-search"
            type="search"
            placeholder="Filter by name or category…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="block min-h-9 w-full rounded-lg border border-line bg-paper px-3 py-1.5 text-sm"
          />
        </div>
      </div>

      {/* Product Rows */}
      {filtered.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line bg-card py-12 text-center text-sm text-muted">
          No products match this view.
        </p>
      ) : (
        <ul className="space-y-3">
          {filtered.map((p) => {
            const isArchived = p.archivedAt !== null;
            return (
              <li
                key={p.id}
                data-testid="admin-product-row"
                className={`flex flex-col justify-between gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center sm:p-5 ${
                  isArchived ? "border-line/70 bg-paper/70 opacity-80" : "border-line bg-card"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-display text-lg font-bold">{p.name}</p>
                    {isArchived ? (
                      <span className="rounded-full bg-stone-200 px-2.5 py-0.5 text-xs font-bold uppercase text-stone-700">
                        Archived
                      </span>
                    ) : (
                      <StockBadge stock={p.stock} showCount />
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-muted">
                    {p.category.name} · <code className="text-[11px]">/{p.slug}</code> · {p._count.orderItems} order line(s)
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="mr-2 font-display text-lg font-bold">{formatINR(p.pricePaise)}</span>
                  <Button variant="secondary" size="sm" onClick={() => startEdit(p)}>
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className={isArchived ? "text-leaf hover:bg-leaf-soft" : "text-danger hover:bg-danger-soft"}
                    loading={archivingId === p.id}
                    loadingText="Updating…"
                    onClick={() => toggleArchive(p)}
                  >
                    {isArchived ? "Restore" : "Archive"}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
