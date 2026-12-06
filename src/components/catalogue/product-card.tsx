import Link from "next/link";
import type { CatalogueProduct } from "@/lib/data/catalogue";
import { formatINR } from "@/lib/money";
import { ProductArtwork } from "@/components/catalogue/product-artwork";
import { StockBadge } from "@/components/catalogue/stock-badge";

export function ProductCard({
  product,
  action,
}: {
  product: CatalogueProduct;
  action?: React.ReactNode;
}) {
  return (
    <article
      data-testid="product-card"
      className="group flex flex-col justify-between rounded-2xl border border-line bg-card p-4 transition-shadow hover:shadow-md"
    >
      <div>
        <Link href={`/products/${product.slug}`} className="block rounded-xl focus:outline-none">
          <ProductArtwork name={product.name} categorySlug={product.category.slug} imageUrl={product.imageUrl} />
        </Link>

        <div className="mt-3.5 flex items-center justify-between gap-2">
          <Link
            href={`/?category=${encodeURIComponent(product.category.slug)}`}
            className="text-xs font-semibold uppercase tracking-wider text-muted hover:text-brand"
          >
            {product.category.name}
          </Link>
          <StockBadge stock={product.stock} />
        </div>

        <h2 className="mt-1.5 font-display text-lg font-bold leading-snug">
          <Link href={`/products/${product.slug}`} className="hover:text-brand">
            {product.name}
          </Link>
        </h2>

        <p className="mt-1 line-clamp-2 text-sm text-muted">{product.description}</p>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-line/70 pt-3.5">
        <p className="font-display text-xl font-bold text-ink" data-testid="product-price">
          {formatINR(product.pricePaise)}
        </p>
        {action ?? (
          <Link
            href={`/products/${product.slug}`}
            className="inline-flex min-h-9 items-center rounded-lg border border-line bg-paper px-3.5 text-sm font-semibold text-ink transition-colors hover:border-brand hover:bg-brand-soft hover:text-brand"
          >
            View details
          </Link>
        )}
      </div>
    </article>
  );
}
