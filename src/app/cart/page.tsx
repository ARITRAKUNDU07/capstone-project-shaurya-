import type { Metadata } from "next";
import { requireAuthPage } from "@/lib/auth/guards";
import { getCartView } from "@/lib/data/cart";
import { CartClient } from "@/components/cart/cart-client";

export const metadata: Metadata = { title: "Shopping cart" };

export default async function CartPage() {
  const user = await requireAuthPage("/cart");
  const cart = await getCartView(user.id);

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <h1 className="font-display text-3xl font-bold">Your shopping cart</h1>
      <p className="mt-1 text-sm text-muted">
        Prices are verified live in ₹ INR. Stock is reserved when you complete checkout.
      </p>
      <div className="mt-6">
        <CartClient initialCart={cart} />
      </div>
    </main>
  );
}
