"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { addressSchema } from "@/lib/validation/profile";
import type { PaymentMethodLiteral } from "@/lib/orders/transitions";
import type { CartView } from "@/lib/data/cart";
import type { SavedAddressItem } from "@/components/profile/profile-manager";
import { formatINR } from "@/lib/money";
import { apiRequest, firstErrors } from "@/lib/client/api-client";
import { Field } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

type Props = {
  cart: CartView;
  savedAddresses: SavedAddressItem[];
  defaultName: string;
};

export function CheckoutClient({ cart, savedAddresses, defaultName }: Props) {
  const router = useRouter();
  const submittingRef = useRef(false);
  // Generated once per checkout mount so accidental double-clicks or retries never create two orders.
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const [addressMode, setAddressMode] = useState<"saved" | "new">(
    savedAddresses.length > 0 ? "saved" : "new",
  );
  const [savedAddressId, setSavedAddressId] = useState<string>(savedAddresses[0]?.id ?? "");
  const [address, setAddress] = useState({
    fullName: defaultName,
    phone: "",
    line1: "",
    line2: "",
    city: "",
    state: "",
    postalCode: "",
    country: "India",
  });
  const [saveAddress, setSaveAddress] = useState(savedAddresses.length === 0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodLiteral>("COD");

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submittingRef.current) return;
    setFormError(null);

    if (addressMode === "saved") {
      if (!savedAddressId) {
        setFormError("Please select a shipping address.");
        return;
      }
      setFieldErrors({});
    } else {
      const parsedAddr = addressSchema.safeParse(address);
      if (!parsedAddr.success) {
        setFieldErrors(firstErrors(z.flattenError(parsedAddr.error).fieldErrors));
        return;
      }
      setFieldErrors({});
    }

    submittingRef.current = true;
    setSubmitting(true);

    const payload =
      addressMode === "saved"
        ? {
            addressMode: "saved" as const,
            savedAddressId,
            paymentMethod,
            idempotencyKey,
          }
        : {
            addressMode: "new" as const,
            address,
            saveAddress,
            paymentMethod,
            idempotencyKey,
          };

    const res = await apiRequest<{ order: { id: string } }>("/api/orders", {
      method: "POST",
      body: payload,
    });

    if (res.ok) {
      router.replace(`/orders/${res.data.order.id}?placed=1`);
      router.refresh();
      return;
    }

    submittingRef.current = false;
    setSubmitting(false);
    setFieldErrors(firstErrors(res.error.fieldErrors));
    setFormError(res.error.message);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-8 lg:grid-cols-12 lg:items-start">
      <div className="space-y-6 lg:col-span-7">
        {formError ? <Alert tone="error">{formError}</Alert> : null}

        {/* Step 1: Shipping Address */}
        <section className="rounded-3xl border border-line bg-card p-6 sm:p-7" aria-labelledby="shipping-heading">
          <h2 id="shipping-heading" className="font-display text-xl font-bold">
            1. Delivery address
          </h2>

          {savedAddresses.length > 0 ? (
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setAddressMode("saved")}
                  className={`rounded-full border px-4 py-1.5 text-xs font-bold uppercase tracking-wider ${
                    addressMode === "saved"
                      ? "border-brand bg-brand text-white"
                      : "border-line bg-paper text-muted hover:text-ink"
                  }`}
                >
                  Saved addresses ({savedAddresses.length})
                </button>
                <button
                  type="button"
                  onClick={() => setAddressMode("new")}
                  className={`rounded-full border px-4 py-1.5 text-xs font-bold uppercase tracking-wider ${
                    addressMode === "new"
                      ? "border-brand bg-brand text-white"
                      : "border-line bg-paper text-muted hover:text-ink"
                  }`}
                >
                  + New address
                </button>
              </div>

              {addressMode === "saved" ? (
                <fieldset className="mt-3 grid gap-3 sm:grid-cols-2">
                  <legend className="sr-only">Choose a saved delivery address</legend>
                  {savedAddresses.map((addr) => {
                    const checked = savedAddressId === addr.id;
                    return (
                      <label
                        key={addr.id}
                        className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 text-sm transition-colors ${
                          checked ? "border-brand bg-brand-soft/60" : "border-line bg-paper hover:bg-brand-soft/30"
                        }`}
                      >
                        <input
                          type="radio"
                          name="savedAddressId"
                          value={addr.id}
                          checked={checked}
                          onChange={() => setSavedAddressId(addr.id)}
                          className="mt-1 h-4 w-4 accent-brand"
                        />
                        <span>
                          <span className="block font-semibold text-ink">{addr.fullName}</span>
                          <span className="mt-0.5 block text-muted">
                            {addr.line1}
                            {addr.line2 ? `, ${addr.line2}` : ""}
                          </span>
                          <span className="block text-muted">
                            {addr.city}, {addr.state} — {addr.postalCode}
                          </span>
                          <span className="mt-0.5 block text-xs text-muted">+91 {addr.phone}</span>
                        </span>
                      </label>
                    );
                  })}
                </fieldset>
              ) : null}
            </div>
          ) : null}

          {addressMode === "new" ? (
            <div className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Recipient full name"
                  name="fullName"
                  autoComplete="name"
                  value={address.fullName}
                  onChange={(e) => setAddress((v) => ({ ...v, fullName: e.target.value }))}
                  error={fieldErrors.fullName}
                  required
                />
                <Field
                  label="10-digit mobile number"
                  name="phone"
                  inputMode="numeric"
                  placeholder="9876543210"
                  value={address.phone}
                  onChange={(e) => setAddress((v) => ({ ...v, phone: e.target.value }))}
                  error={fieldErrors.phone}
                  required
                />
              </div>
              <Field
                label="Address line 1"
                name="line1"
                placeholder="House / Flat No., Building, Street"
                value={address.line1}
                onChange={(e) => setAddress((v) => ({ ...v, line1: e.target.value }))}
                error={fieldErrors.line1}
                required
              />
              <Field
                label="Address line 2 (optional)"
                name="line2"
                placeholder="Landmark, Area"
                value={address.line2}
                onChange={(e) => setAddress((v) => ({ ...v, line2: e.target.value }))}
                error={fieldErrors.line2}
              />
              <div className="grid gap-4 sm:grid-cols-3">
                <Field
                  label="City"
                  name="city"
                  value={address.city}
                  onChange={(e) => setAddress((v) => ({ ...v, city: e.target.value }))}
                  error={fieldErrors.city}
                  required
                />
                <Field
                  label="State"
                  name="state"
                  value={address.state}
                  onChange={(e) => setAddress((v) => ({ ...v, state: e.target.value }))}
                  error={fieldErrors.state}
                  required
                />
                <Field
                  label="PIN code"
                  name="postalCode"
                  inputMode="numeric"
                  placeholder="560001"
                  value={address.postalCode}
                  onChange={(e) => setAddress((v) => ({ ...v, postalCode: e.target.value }))}
                  error={fieldErrors.postalCode}
                  required
                />
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 pt-1 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={saveAddress}
                  onChange={(e) => setSaveAddress(e.target.checked)}
                  className="h-4 w-4 rounded border-line accent-brand"
                />
                Save this address to my profile for future orders
              </label>
            </div>
          ) : null}
        </section>

        {/* Step 2: Simulated Payment */}
        <section className="rounded-3xl border border-line bg-card p-6 sm:p-7" aria-labelledby="payment-heading">
          <h2 id="payment-heading" className="font-display text-xl font-bold">
            2. Payment method (Simulated)
          </h2>
          <p className="mt-1 text-xs text-muted">
            Demo store: payments are simulated. We never ask for, transmit, or store real card details.
          </p>

          <fieldset className="mt-4 space-y-3">
            <legend className="sr-only">Payment method</legend>

            <label
              className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-colors ${
                paymentMethod === "COD" ? "border-brand bg-brand-soft/60" : "border-line bg-paper hover:bg-brand-soft/30"
              }`}
            >
              <input
                type="radio"
                name="paymentMethod"
                value="COD"
                checked={paymentMethod === "COD"}
                onChange={() => setPaymentMethod("COD")}
                className="mt-1 h-4 w-4 accent-brand"
              />
              <span>
                <span className="block text-sm font-bold text-ink">Cash on Delivery (COD)</span>
                <span className="mt-0.5 block text-xs text-muted">
                  Pay in cash or UPI when your parcel arrives at your doorstep.
                </span>
              </span>
            </label>

            <label
              className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-colors ${
                paymentMethod === "MOCK_CARD" ? "border-brand bg-brand-soft/60" : "border-line bg-paper hover:bg-brand-soft/30"
              }`}
            >
              <input
                type="radio"
                name="paymentMethod"
                value="MOCK_CARD"
                checked={paymentMethod === "MOCK_CARD"}
                onChange={() => setPaymentMethod("MOCK_CARD")}
                className="mt-1 h-4 w-4 accent-brand"
              />
              <span>
                <span className="block text-sm font-bold text-ink">Simulated Card Payment (Test Mode)</span>
                <span className="mt-0.5 block text-xs text-muted">
                  Approves immediately as a simulated card transaction—no card number, expiry, or CVV collected.
                </span>
              </span>
            </label>
          </fieldset>
        </section>
      </div>

      {/* Order Summary */}
      <aside
        aria-labelledby="checkout-summary-heading"
        className="rounded-3xl border border-line bg-card p-6 sm:p-7 lg:col-span-5"
      >
        <div className="flex items-baseline justify-between">
          <h2 id="checkout-summary-heading" className="font-display text-xl font-bold">
            Order summary
          </h2>
          <Link href="/cart" className="text-xs font-semibold text-brand hover:underline">
            Edit cart
          </Link>
        </div>

        <ul className="mt-4 divide-y divide-line border-y border-line">
          {cart.items.map((item) => (
            <li key={item.id} className="flex items-start justify-between gap-3 py-3 text-sm">
              <div>
                <p className="font-semibold text-ink">{item.name}</p>
                <p className="text-xs text-muted">
                  Qty {item.quantity} × {formatINR(item.unitPricePaise)}
                </p>
              </div>
              <p className="font-semibold">{formatINR(item.lineTotalPaise)}</p>
            </li>
          ))}
        </ul>

        <dl className="mt-4 space-y-2.5 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted">Subtotal ({cart.itemCount} items)</dt>
            <dd className="font-semibold">{formatINR(cart.subtotalPaise)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted">Shipping</dt>
            <dd className="font-semibold">{cart.shippingPaise === 0 ? "Free" : formatINR(cart.shippingPaise)}</dd>
          </div>
          <div className="flex items-baseline justify-between border-t border-line pt-3">
            <dt className="text-base font-bold">Total payable</dt>
            <dd className="font-display text-2xl font-bold text-ink" data-testid="checkout-total">
              {formatINR(cart.totalPaise)}
            </dd>
          </div>
        </dl>

        <Button
          type="submit"
          size="lg"
          className="mt-6 w-full"
          loading={submitting}
          loadingText="Placing your order…"
          disabled={cart.hasStockIssue}
        >
          Place order · {formatINR(cart.totalPaise)}
        </Button>

        <p className="mt-3 text-center text-xs text-muted">
          Server-verified pricing &amp; atomic stock reservation. Cancel any time while your order is pending.
        </p>
      </aside>
    </form>
  );
}
