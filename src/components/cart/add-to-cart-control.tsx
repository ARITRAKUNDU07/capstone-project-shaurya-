"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiRequest } from "@/lib/client/api-client";
import { Button, buttonClasses } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

type Props = {
  productId: string;
  productName: string;
  productSlug: string;
  stock: number;
  mode?: "compact" | "detail";
};

export function AddToCartControl({ productId, productName, productSlug, stock, mode = "detail" }: Props) {
  const router = useRouter();
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const maxAllowed = Math.max(1, Math.min(stock, 99));

  async function handleAdd(qty: number) {
    if (loading || stock <= 0) return;
    setFeedback(null);
    setLoading(true);
    const res = await apiRequest<{ cart: { itemCount: number } }>("/api/cart/items", {
      method: "POST",
      body: { productId, quantity: qty },
    });
    setLoading(false);

    if (!res.ok) {
      if (res.error.status === 401) {
        router.push(`/login?next=${encodeURIComponent(`/products/${productSlug}`)}`);
        return;
      }
      setFeedback({ tone: "error", text: res.error.message });
      return;
    }

    setFeedback({ tone: "success", text: `Added ${qty} item${qty > 1 ? "s" : ""} to your cart.` });
    router.refresh();
  }

  if (mode === "compact") {
    if (stock <= 0) {
      return (
        <span className="inline-flex min-h-9 items-center rounded-lg border border-line/70 bg-paper px-3 text-xs font-semibold text-muted">
          Sold out
        </span>
      );
    }

    return (
      <div className="flex flex-col items-end">
        <Button
          type="button"
          size="sm"
          variant={feedback?.tone === "success" ? "secondary" : "primary"}
          loading={loading}
          loadingText="Adding…"
          onClick={() => handleAdd(1)}
          aria-label={`Add ${productName} to cart`}
        >
          {feedback?.tone === "success" ? "Added ✓" : "+ Add"}
        </Button>
        {feedback?.tone === "error" ? (
          <span role="alert" className="mt-1 max-w-40 text-right text-[11px] font-medium text-danger">
            {feedback.text}
          </span>
        ) : null}
      </div>
    );
  }

  if (stock <= 0) {
    return (
      <Alert tone="error">
        Currently out of stock. Check back soon or explore similar items below.
      </Alert>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor={`qty-${productId}`} className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
            Quantity
          </label>
          <div className="inline-flex items-center rounded-lg border border-line bg-paper">
            <button
              type="button"
              aria-label="Decrease quantity"
              disabled={quantity <= 1 || loading}
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="grid h-11 w-11 place-items-center text-lg font-bold text-ink hover:bg-brand-soft disabled:opacity-40"
            >
              −
            </button>
            <input
              id={`qty-${productId}`}
              type="number"
              min={1}
              max={maxAllowed}
              value={quantity}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isInteger(n)) {
                  setQuantity(Math.max(1, Math.min(maxAllowed, n)));
                }
              }}
              className="h-11 w-14 border-x border-line bg-card text-center text-sm font-semibold text-ink focus:outline-none"
            />
            <button
              type="button"
              aria-label="Increase quantity"
              disabled={quantity >= maxAllowed || loading}
              onClick={() => setQuantity((q) => Math.min(maxAllowed, q + 1))}
              className="grid h-11 w-11 place-items-center text-lg font-bold text-ink hover:bg-brand-soft disabled:opacity-40"
            >
              +
            </button>
          </div>
        </div>

        <Button
          type="button"
          size="lg"
          className="flex-1 sm:flex-none"
          loading={loading}
          loadingText="Adding to cart…"
          onClick={() => handleAdd(quantity)}
        >
          Add to cart
        </Button>

        <Link href="/cart" className={buttonClasses("secondary", "lg")}>
          View cart
        </Link>
      </div>

      {feedback ? <Alert tone={feedback.tone}>{feedback.text}</Alert> : null}
    </div>
  );
}
