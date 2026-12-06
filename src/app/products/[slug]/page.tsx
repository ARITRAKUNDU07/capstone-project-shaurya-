import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProductBySlug, getRelatedProducts } from "@/lib/data/catalogue";
import { formatINR } from "@/lib/money";
import { ProductArtwork } from "@/components/catalogue/product-artwork";
import { StockBadge } from "@/components/catalogue/stock-badge";
import { ProductCard } from "@/components/catalogue/product-card";
import { AddToCartControl } from "@/components/cart/add-to-cart-control";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Product not found" };
  return {
    title: product.name,
    description: product.description,
  };
}

export default async function ProductDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) {
    notFound();
  }

  const related = await getRelatedProducts(product.category.id, product.id);

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2 text-sm text-muted">
        <Link href="/" className="hover:text-brand">
          Shop
        </Link>
        <span aria-hidden="true">/</span>
        <Link href={`/?category=${encodeURIComponent(product.category.slug)}`} className="hover:text-brand">
          {product.category.name}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="font-semibold text-ink">{product.name}</span>
      </nav>

      <section className="grid gap-8 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-6">
          <ProductArtwork
            name={product.name}
            categorySlug={product.category.slug}
            imageUrl={product.imageUrl}
            size="hero"
          />
        </div>

        <div className="rounded-3xl border border-line bg-card p-6 sm:p-8 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              href={`/?category=${encodeURIComponent(product.category.slug)}`}
              className="text-xs font-bold uppercase tracking-widest text-brand hover:underline"
            >
              {product.category.name}
            </Link>
            <StockBadge stock={product.stock} showCount />
          </div>

          <h1 className="mt-3 font-display text-3xl font-bold leading-tight sm:text-4xl">{product.name}</h1>

          <p className="mt-4 font-display text-3xl font-bold text-ink" data-testid="detail-price">
            {formatINR(product.pricePaise)}
          </p>
          <p className="mt-0.5 text-xs text-muted">Inclusive of all taxes · Free shipping on orders ₹999+</p>

          <p className="mt-5 leading-relaxed text-ink/90">{product.description}</p>

          <div className="mt-6 border-t border-line pt-6">
            <AddToCartControl
              productId={product.id}
              productName={product.name}
              productSlug={product.slug}
              stock={product.stock}
              mode="detail"
            />
          </div>

          <dl className="mt-6 grid gap-3 border-t border-line pt-5 text-xs text-muted sm:grid-cols-3">
            <div>
              <dt className="font-bold text-ink">Payment options</dt>
              <dd className="mt-0.5">Cash on Delivery &amp; simulated card</dd>
            </div>
            <div>
              <dt className="font-bold text-ink">Easy cancellation</dt>
              <dd className="mt-0.5">Cancel instantly while order is pending</dd>
            </div>
            <div>
              <dt className="font-bold text-ink">Pan-India dispatch</dt>
              <dd className="mt-0.5">Ships within 24 hours from Bengaluru</dd>
            </div>
          </dl>
        </div>
      </section>

      {related.length > 0 ? (
        <section aria-labelledby="related-heading" className="mt-14">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="related-heading" className="font-display text-2xl font-bold">
              More in {product.category.name}
            </h2>
            <Link
              href={`/?category=${encodeURIComponent(product.category.slug)}`}
              className="text-sm font-semibold text-brand hover:underline"
            >
              View all →
            </Link>
          </div>
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard
                key={item.id}
                product={item}
                action={
                  <AddToCartControl
                    productId={item.id}
                    productName={item.name}
                    productSlug={item.slug}
                    stock={item.stock}
                    mode="compact"
                  />
                }
              />
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}
