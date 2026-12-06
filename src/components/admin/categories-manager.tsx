"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { createCategorySchema, slugify } from "@/lib/validation/admin";
import { apiRequest, firstErrors } from "@/lib/client/api-client";
import { Field } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

export type AdminCategoryRow = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  _count: { products: number };
};

export function CategoriesManager({ initialCategories }: { initialCategories: AdminCategoryRow[] }) {
  const router = useRouter();
  const [categories, setCategories] = useState<AdminCategoryRow[]>(initialCategories);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [form, setForm] = useState({ name: "", slug: "", description: "" });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  function startCreate() {
    setEditingId(null);
    setForm({ name: "", slug: "", description: "" });
    setFieldErrors({});
    setBanner(null);
    setCreating(true);
  }

  function startEdit(c: AdminCategoryRow) {
    setCreating(false);
    setEditingId(c.id);
    setForm({ name: c.name, slug: c.slug, description: c.description ?? "" });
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

    const parsed = createCategorySchema.safeParse({
      name: form.name,
      slug: form.slug || slugify(form.name),
      description: form.description,
    });
    if (!parsed.success) {
      setFieldErrors(firstErrors(z.flattenError(parsed.error).fieldErrors));
      return;
    }
    setFieldErrors({});
    setSaving(true);

    if (editingId) {
      const res = await apiRequest<{ category: AdminCategoryRow }>(`/api/admin/categories/${editingId}`, {
        method: "PATCH",
        body: parsed.data,
      });
      setSaving(false);
      if (!res.ok) {
        setFieldErrors(firstErrors(res.error.fieldErrors));
        setBanner({ tone: "error", text: res.error.message });
        return;
      }
      setCategories((prev) => prev.map((c) => (c.id === editingId ? res.data.category : c)));
      setEditingId(null);
      setBanner({ tone: "success", text: `Updated category "${res.data.category.name}".` });
      router.refresh();
      return;
    }

    const res = await apiRequest<{ category: AdminCategoryRow }>("/api/admin/categories", {
      method: "POST",
      body: parsed.data,
    });
    setSaving(false);
    if (!res.ok) {
      setFieldErrors(firstErrors(res.error.fieldErrors));
      setBanner({ tone: "error", text: res.error.message });
      return;
    }
    setCategories((prev) => [...prev, res.data.category].sort((a, b) => a.name.localeCompare(b.name)));
    setCreating(false);
    setBanner({ tone: "success", text: `Created category "${res.data.category.name}".` });
    router.refresh();
  }

  async function onDelete(c: AdminCategoryRow) {
    if (deletingId) return;
    setBanner(null);
    setDeletingId(c.id);
    const res = await apiRequest<{ deleted: boolean }>(`/api/admin/categories/${c.id}`, {
      method: "DELETE",
    });
    setDeletingId(null);
    if (!res.ok) {
      setBanner({ tone: "error", text: res.error.message });
      return;
    }
    setCategories((prev) => prev.filter((item) => item.id !== c.id));
    setBanner({ tone: "success", text: `Deleted category "${c.name}".` });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Categories</h1>
          <p className="mt-1 text-sm text-muted">Organise products into browseable storefront sections.</p>
        </div>
        {!creating && !editingId ? (
          <Button onClick={startCreate}>+ New category</Button>
        ) : null}
      </div>

      {banner ? <Alert tone={banner.tone}>{banner.text}</Alert> : null}

      {creating || editingId ? (
        <form
          onSubmit={onSubmit}
          noValidate
          className="space-y-4 rounded-3xl border border-brand/40 bg-card p-6"
          aria-label={editingId ? "Edit category" : "Create category"}
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold">{editingId ? "Edit category" : "New category"}</h2>
            <Button type="button" variant="ghost" size="sm" onClick={cancelForm}>
              Cancel
            </Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Category name"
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
          <Field
            label="Description (optional)"
            name="description"
            value={form.description}
            onChange={(e) => setForm((v) => ({ ...v, description: e.target.value }))}
            error={fieldErrors.description}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={cancelForm}>
              Cancel
            </Button>
            <Button type="submit" loading={saving} loadingText="Saving…">
              {editingId ? "Save changes" : "Create category"}
            </Button>
          </div>
        </form>
      ) : null}

      {categories.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line bg-card py-12 text-center text-sm text-muted">
          No categories configured.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {categories.map((c) => (
            <li
              key={c.id}
              data-testid="admin-category-card"
              className="flex flex-col justify-between rounded-2xl border border-line bg-card p-5"
            >
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-lg font-bold">{c.name}</h3>
                  <span className="rounded-full bg-paper px-2.5 py-0.5 text-xs font-semibold text-muted">
                    {c._count.products} {c._count.products === 1 ? "product" : "products"}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-muted">
                  <code>/{c.slug}</code>
                </p>
                {c.description ? <p className="mt-2 text-sm text-muted">{c.description}</p> : null}
              </div>

              <div className="mt-4 flex justify-end gap-2 border-t border-line/70 pt-3">
                <Button variant="secondary" size="sm" onClick={() => startEdit(c)}>
                  Edit
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-danger hover:bg-danger-soft"
                  loading={deletingId === c.id}
                  loadingText="Deleting…"
                  disabled={c._count.products > 0}
                  title={c._count.products > 0 ? "Move products out of this category before deleting" : "Delete category"}
                  onClick={() => onDelete(c)}
                >
                  Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
