import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireAuthPage } from "@/lib/auth/guards";
import { getCartView } from "@/lib/data/cart";
import { CheckoutClient } from "@/components/checkout/checkout-client";
import { buttonClasses } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const user = await requireAuthPage("/checkout");
  const [cart, savedAddresses] = await Promise.all([
    getCartView(user.id),
    db.address.findMany({
      where: { userId: user.id, isSaved: true },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        fullName: true,
        phone: true,
        line1: true,
        line2: true,
        city: true,
        state: true,
        postalCode: true,
        country: true,
      },
    }),
  ]);

  if (cart.items.length === 0) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <h1 className="font-display text-3xl font-bold">Checkout</h1>
        <section className="mt-6 rounded-3xl border border-dashed border-line bg-card px-6 py-14 text-center">
          <h2 className="font-display text-xl font-bold">Nothing to check out yet</h2>
          <p className="mt-2 text-sm text-muted">Add items to your cart first, then return here to complete your order.</p>
          <div className="mt-6">
            <Link href="/" className={buttonClasses("primary", "lg")}>
              Browse catalogue
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <h1 className="font-display text-3xl font-bold">Checkout</h1>
      <p className="mt-1 text-sm text-muted">Confirm your shipping address and simulated payment method.</p>

      {cart.hasStockIssue ? (
        <div className="mt-5">
          <Alert tone="warning">
            Some items in your cart exceed current stock.{" "}
            <Link href="/cart" className="font-bold underline">
              Update your cart
            </Link>{" "}
            before placing your order.
          </Alert>
        </div>
      ) : null}

      <div className="mt-6">
        <CheckoutClient cart={cart} savedAddresses={savedAddresses} defaultName={user.name} />
      </div>
    </main>
  );
}
