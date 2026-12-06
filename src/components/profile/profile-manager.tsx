"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { addressSchema, updateProfileSchema } from "@/lib/validation/profile";
import { apiRequest, firstErrors } from "@/lib/client/api-client";
import { Field } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

export type SavedAddressItem = {
  id: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
};

type Props = {
  initialUser: { id: string; name: string; email: string; role: string };
  initialAddresses: SavedAddressItem[];
};

const emptyAddress = {
  fullName: "",
  phone: "",
  line1: "",
  line2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "India",
};

export function ProfileManager({ initialUser, initialAddresses }: Props) {
  const router = useRouter();
  const [name, setName] = useState(initialUser.name);
  const [nameError, setNameError] = useState<string | undefined>();
  const [profileStatus, setProfileStatus] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [savingName, setSavingName] = useState(false);

  const [addresses, setAddresses] = useState<SavedAddressItem[]>(initialAddresses);
  const [addingAddress, setAddingAddress] = useState(false);
  const [addrForm, setAddrForm] = useState({ ...emptyAddress, fullName: initialUser.name });
  const [addrErrors, setAddrErrors] = useState<Record<string, string>>({});
  const [addrBanner, setAddrBanner] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [savingAddr, setSavingAddr] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function onSaveName(e: FormEvent) {
    e.preventDefault();
    if (savingName) return;
    setProfileStatus(null);
    const parsed = updateProfileSchema.safeParse({ name });
    if (!parsed.success) {
      setNameError(firstErrors(z.flattenError(parsed.error).fieldErrors).name);
      return;
    }
    setNameError(undefined);
    setSavingName(true);
    const res = await apiRequest<{ user: { name: string } }>("/api/profile", {
      method: "PATCH",
      body: { name: parsed.data.name },
    });
    setSavingName(false);
    if (!res.ok) {
      setNameError(firstErrors(res.error.fieldErrors).name);
      setProfileStatus({ tone: "error", text: res.error.message });
      return;
    }
    setName(res.data.user.name);
    setProfileStatus({ tone: "success", text: "Profile updated." });
    router.refresh();
  }

  async function onCreateAddress(e: FormEvent) {
    e.preventDefault();
    if (savingAddr) return;
    setAddrBanner(null);
    const parsed = addressSchema.safeParse(addrForm);
    if (!parsed.success) {
      setAddrErrors(firstErrors(z.flattenError(parsed.error).fieldErrors));
      return;
    }
    setAddrErrors({});
    setSavingAddr(true);
    const res = await apiRequest<{ address: SavedAddressItem }>("/api/profile/addresses", {
      method: "POST",
      body: parsed.data,
    });
    setSavingAddr(false);
    if (!res.ok) {
      setAddrErrors(firstErrors(res.error.fieldErrors));
      setAddrBanner({ tone: "error", text: res.error.message });
      return;
    }
    setAddresses((prev) => [res.data.address, ...prev]);
    setAddrForm({ ...emptyAddress, fullName: name });
    setAddingAddress(false);
    setAddrBanner({ tone: "success", text: "Shipping address saved." });
  }

  async function onDeleteAddress(id: string) {
    if (deletingId) return;
    setAddrBanner(null);
    setDeletingId(id);
    const res = await apiRequest<{ deleted: boolean }>(`/api/profile/addresses/${id}`, { method: "DELETE" });
    setDeletingId(null);
    if (!res.ok) {
      setAddrBanner({ tone: "error", text: res.error.message });
      return;
    }
    setAddresses((prev) => prev.filter((a) => a.id !== id));
    setAddrBanner({ tone: "success", text: "Address removed." });
  }

  return (
    <div className="space-y-8">
      {/* Account details */}
      <section className="rounded-2xl border border-line bg-card p-5 sm:p-7" aria-labelledby="account-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="account-heading" className="font-display text-xl font-bold">
            Account details
          </h2>
          <span
            data-testid="profile-role"
            className="rounded-full border border-line bg-paper px-3 py-1 text-xs font-bold uppercase tracking-wider text-muted"
          >
            {initialUser.role}
          </span>
        </div>

        <dl className="mt-4 grid gap-3 border-b border-line pb-5 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted">Display name</dt>
            <dd className="mt-0.5 font-semibold" data-testid="profile-name">
              {name}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Email address</dt>
            <dd className="mt-0.5 break-all font-semibold" data-testid="profile-email">
              {initialUser.email}
            </dd>
          </div>
        </dl>

        <form onSubmit={onSaveName} noValidate className="mt-5 space-y-4">
          {profileStatus ? <Alert tone={profileStatus.tone}>{profileStatus.text}</Alert> : null}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Field
                label="Update full name"
                name="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                error={nameError}
                required
              />
            </div>
            <Button type="submit" loading={savingName} loadingText="Saving…">
              Save name
            </Button>
          </div>
        </form>
      </section>

      {/* Saved addresses */}
      <section className="rounded-2xl border border-line bg-card p-5 sm:p-7" aria-labelledby="addresses-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="addresses-heading" className="font-display text-xl font-bold">
              Saved shipping addresses
            </h2>
            <p className="mt-0.5 text-sm text-muted">Reuse an address in one click at checkout.</p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setAddingAddress((v) => !v)}>
            {addingAddress ? "Cancel" : "Add address"}
          </Button>
        </div>

        {addrBanner ? (
          <div className="mt-4">
            <Alert tone={addrBanner.tone}>{addrBanner.text}</Alert>
          </div>
        ) : null}

        {addingAddress ? (
          <form onSubmit={onCreateAddress} noValidate className="mt-5 space-y-4 rounded-xl border border-line bg-paper p-4 sm:p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Recipient name"
                name="fullName"
                value={addrForm.fullName}
                onChange={(e) => setAddrForm((v) => ({ ...v, fullName: e.target.value }))}
                error={addrErrors.fullName}
                required
              />
              <Field
                label="10-digit mobile number"
                name="phone"
                inputMode="numeric"
                placeholder="9876543210"
                value={addrForm.phone}
                onChange={(e) => setAddrForm((v) => ({ ...v, phone: e.target.value }))}
                error={addrErrors.phone}
                required
              />
            </div>
            <Field
              label="Address line 1"
              name="line1"
              placeholder="House / Flat No., Building, Street"
              value={addrForm.line1}
              onChange={(e) => setAddrForm((v) => ({ ...v, line1: e.target.value }))}
              error={addrErrors.line1}
              required
            />
            <Field
              label="Address line 2 (optional)"
              name="line2"
              placeholder="Area, Landmark"
              value={addrForm.line2}
              onChange={(e) => setAddrForm((v) => ({ ...v, line2: e.target.value }))}
              error={addrErrors.line2}
            />
            <div className="grid gap-4 sm:grid-cols-3">
              <Field
                label="City"
                name="city"
                value={addrForm.city}
                onChange={(e) => setAddrForm((v) => ({ ...v, city: e.target.value }))}
                error={addrErrors.city}
                required
              />
              <Field
                label="State"
                name="state"
                value={addrForm.state}
                onChange={(e) => setAddrForm((v) => ({ ...v, state: e.target.value }))}
                error={addrErrors.state}
                required
              />
              <Field
                label="PIN code"
                name="postalCode"
                inputMode="numeric"
                placeholder="560001"
                value={addrForm.postalCode}
                onChange={(e) => setAddrForm((v) => ({ ...v, postalCode: e.target.value }))}
                error={addrErrors.postalCode}
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="submit" loading={savingAddr} loadingText="Saving address…">
                Save address
              </Button>
            </div>
          </form>
        ) : null}

        {addresses.length === 0 ? (
          <p className="mt-5 rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">
            No saved addresses yet. Add one above or save an address during checkout.
          </p>
        ) : (
          <ul className="mt-5 grid gap-4 sm:grid-cols-2">
            {addresses.map((addr) => (
              <li key={addr.id} className="flex flex-col justify-between rounded-xl border border-line bg-paper p-4 text-sm">
                <div>
                  <p className="font-semibold text-ink">{addr.fullName}</p>
                  <p className="mt-1 text-muted">
                    {addr.line1}
                    {addr.line2 ? `, ${addr.line2}` : ""}
                  </p>
                  <p className="text-muted">
                    {addr.city}, {addr.state} — {addr.postalCode}
                  </p>
                  <p className="mt-1 text-xs text-muted">Phone: +91 {addr.phone}</p>
                </div>
                <div className="mt-4 flex justify-end">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-danger hover:bg-danger-soft"
                    loading={deletingId === addr.id}
                    loadingText="Removing…"
                    onClick={() => onDeleteAddress(addr.id)}
                  >
                    Remove
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
