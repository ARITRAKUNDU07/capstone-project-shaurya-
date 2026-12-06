import Link from "next/link";

function buildPageHref(baseParams: Record<string, string | undefined>, page: number): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(baseParams)) {
    if (v && k !== "page") sp.set(k, v);
  }
  if (page > 1) sp.set("page", String(page));
  const qs = sp.toString();
  return qs ? `/?${qs}` : "/";
}

export function Pagination({
  page,
  totalPages,
  baseParams,
}: {
  page: number;
  totalPages: number;
  baseParams: Record<string, string | undefined>;
}) {
  if (totalPages <= 1) return null;

  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);

  return (
    <nav aria-label="Catalogue pagination" className="mt-10 flex flex-wrap items-center justify-center gap-2">
      {page > 1 ? (
        <Link
          href={buildPageHref(baseParams, page - 1)}
          className="inline-flex min-h-10 items-center rounded-lg border border-line bg-card px-3.5 text-sm font-semibold hover:bg-brand-soft"
        >
          ← Previous
        </Link>
      ) : (
        <span className="inline-flex min-h-10 items-center rounded-lg border border-line/50 bg-paper px-3.5 text-sm text-muted/60">
          ← Previous
        </span>
      )}

      {pages.map((p) => (
        <Link
          key={p}
          href={buildPageHref(baseParams, p)}
          aria-current={p === page ? "page" : undefined}
          className={`inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border px-3 text-sm font-semibold transition-colors ${
            p === page
              ? "border-brand bg-brand text-white"
              : "border-line bg-card text-ink hover:bg-brand-soft"
          }`}
        >
          {p}
        </Link>
      ))}

      {page < totalPages ? (
        <Link
          href={buildPageHref(baseParams, page + 1)}
          className="inline-flex min-h-10 items-center rounded-lg border border-line bg-card px-3.5 text-sm font-semibold hover:bg-brand-soft"
        >
          Next →
        </Link>
      ) : (
        <span className="inline-flex min-h-10 items-center rounded-lg border border-line/50 bg-paper px-3.5 text-sm text-muted/60">
          Next →
        </span>
      )}
    </nav>
  );
}
