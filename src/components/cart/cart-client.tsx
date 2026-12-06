"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FREE_SHIPPING_THRESHOLD_PAISE } from "@/lib/shipping";
import type { CartView } from "@/lib/data/cart";
import { formatINR } from "@/lib/money";
import { apiRequest } from "@/lib/client/api-client";
import { ProductArtwork } from "@/components/catalogue/product-artwork";
import { Button, buttonClasses } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

export function CartClient({ initialCart }: { initialCart: CartView }) {
  const router = useRouter();
  const [cart, setCart] = useState<CartView>(initialCart);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  const [banner, setBanner] = useState<{ tone: "error" | "success" | "warning"; text: string } | null>(null);

  async function updateQty(itemId: string, nextQty: number) {
    if (busyItemId || clearing || nextQty < 1) return;
    setBanner(null);
    setBusyItemId(itemId);
    const res = await apiRequest<{ cart: CartView }>(`/api/cart/items/${itemId}`, {
      method: "PATCH",
      body: { quantity: nextQty },
    });
    setBusyItemId(null);
    if (!res.ok) {
      setBanner({ tone: "error", text: res.error.message });
      return;
    }
    setCart(res.data.cart);
    router.refresh();
  }

  async function removeItem(itemId: string) {
    if (busyItemId || clearing) return;
    setBanner(null);
    setBusyItemId(itemId);
    const res = await apiRequest<{ cart: CartView }>(`/api/cart/items/${itemId}`, {
      method: "DELETE",
    });
    setBusyItemId(null);
    if (!res.ok) {
      setBanner({ tone: "error", text: res.error.message });
      return;
    }
    setCart(res.data.cart);
    setBanner({ tone: "success", text: "Item removed from cart." });
    router.refresh();
  }

  async function clearCart() {
    if (clearing || busyItemId) return;
    setBanner(null);
    setClearing(true);
    const res = await apiRequest<{ cart: CartView }>("/api/cart", { method: "DELETE" });
    setClearing(false);
    if (!res.ok) {
      setBanner({ tone: "error", text: res.error.message });
      return;
    }
    setCart(res.data.cart);
    router.refresh();
  }

  if (cart.items.length === 0) {
    return (
      <section className="rounded-3xl border border-dashed border-line bg-card px-6 py-16 text-center">
        <h2 className="font-display text-2xl font-bold">Your cart is empty</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">
          Add everyday essentials from our catalogue—your selections stay saved to your account across devices.
        </p>
        <div className="mt-6">
          <Link href="/" className={buttonClasses("primary", "lg")}>
            Browse products
          </Link>
        </div>
      </section>
    );
  }

  const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD_PAISE - cart.subtotalPaise);

  return (
    <div className="space-y-5">
      {banner ? <Alert tone={banner.tone}>{banner.text}</Alert> : null}
      {cart.hasStockIssue ? (
        <Alert tone="warning">
          One or more items in your cart exceed available stock or are no longer available. Adjust quantities below before checking out.
        </Alert>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        {/* Line items */}
        <section aria-label="Cart items" className="space-y-4 lg:col-span-8">
          <ul className="space-y-4">
            {cart.items.map((item) => {
              const isBusy = busyItemId === item.id;
              return (
                <li
                  key={item.id}
                  data-testid="cart-item"
                  className="rounded-2xl border border-line bg-card p-4 sm:p-5"
                >
                  <div className="flex items-start gap-4">
                    <Link href={`/products/${item.slug}`} className="shrink-0">
                      <ProductArtwork
                        name={item.name}
                        categorySlug={item.categorySlug}
                        imageUrl={item.imageUrl}
                        size="thumb"
                      />
                    </Link>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                            {item.categoryName}
                          </p>
                          <Link href={`/products/${item.slug}`} className="font-display text-lg font-bold hover:text-brand">
                            {item.name}
                          </Link>
                        </div>
                        <p className="font-display text-lg font-bold" data-testid="cart-line-total">
                          {formatINR(item.lineTotalPaise)}
                        </p>
                      </div>

                      <p className="mt-0.5 text-xs text-muted">
                        {formatINR(item.unitPricePaise)} each ·{" "}
                        {item.archived
                          ? "No longer available"
                          : item.stock <= 0
                            ? "Out of stock"
                            : `${item.stock} in stock`}
                      </p>

                      {item.exceedsStock ? (
                        <p className="mt-1.5 text-xs font-semibold text-danger">
                          {item.archived
                            ? "This product has been archived—please remove it."
                            : item.stock <= 0
                              ? "Currently out of stock—remove this item to continue."
                              : `Only ${item.stock} left in stock—reduce quantity to ${item.stock} or fewer.`}
                        </p>
                      ) : null}

                      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
                        <div className="inline-flex items-center rounded-lg border border-line bg-paper">
                          <button
                            type="button"
                            aria-label={`Decrease quantity of ${item.name}`}
                            disabled={item.quantity <= 1 || isBusy}
                            onClick={() => updateQty(item.id, item.quantity - 1)}
                            className="grid h-9 w-9 place-items-center text-base font-bold hover:bg-brand-soft disabled:opacity-40"
                          >
                            −
                          </button>
                          <span
                            data-testid="cart-item-qty"
                            aria-live="polite"
                            className="grid h-9 min-w-10 place-items-center border-x border-line bg-card px-2 text-sm font-semibold"
                          >
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase quantity of ${item.name}`}
                            disabled={item.archived || item.quantity >= item.stock || isBusy}
                            onClick={() => updateQty(item.id, item.quantity + 1)}
                            className="grid h-9 w-9 place-items-center text-base font-bold hover:bg-brand-soft disabled:opacity-40"
                          >
                            +
                          </button>
                        </div>

                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-danger hover:bg-danger-soft"
                          loading={isBusy}
                          loadingText="Updating…"
                          onClick={() => removeItem(item.id)}
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <Link href="/" className="text-sm font-semibold text-brand hover:underline">
              ← Continue shopping
            </Link>
            <Button variant="ghost" size="sm" loading={clearing} loadingText="Clearing…" onClick={clearCart}>
              Clear cart
            </Button>
          </div>
        </section>

        {/* Summary */}
        <aside aria-labelledby="summary-heading" className="rounded-3xl border border-line bg-card p-6 lg:col-span-4">
          <h2 id="summary-heading" className="font-display text-xl font-bold">
            Order summary
          </h2>

          <dl className="mt-4 space-y-3 border-b border-line pb-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">Subtotal ({cart.itemCount} {cart.itemCount === 1 ? "item" : "items"})</dt>
              <dd className="font-semibold" data-testid="cart-subtotal">
                {formatINR(cart.subtotalPaise)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Shipping</dt>
              <dd className="font-semibold" data-testid="cart-shipping">
                {cart.shippingPaise === 0 ? "Free" : formatINR(cart.shippingPaise)}
              </dd>
            </div>
          </dl>

          {remainingForFreeShipping > 0 ? (
            <p className="mt-3 rounded-xl bg-brand-soft px-3 py-2 text-xs font-medium text-brand-dark">
              Add {formatINR(remainingForFreeShipping)} more for free shipping across India.
            </p>
          ) : (
            <p className="mt-3 rounded-xl bg-leaf-soft px-3 py-2 text-xs font-medium text-leaf">
              ✓ Your order qualifies for free delivery!
            </p>
          )}

          <div className="mt-4 flex items-baseline justify-between">
            <span className="text-base font-bold">Total</span>
            <span className="font-display text-2xl font-bold" data-testid="cart-total">
              {formatINR(cart.totalPaise)}
            </span>
          </div>

          <div className="mt-6">
            {cart.hasStockIssue ? (
              <Button disabled size="lg" className="w-full">
                Resolve stock issues to checkout
              </Button>
            ) : (
              <Link href="/checkout" className={buttonClasses("primary", "lg", "w-full")}>
                Proceed to checkout →
              </Link>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
