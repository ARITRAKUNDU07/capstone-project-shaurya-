import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireAuthPage } from "@/lib/auth/guards";
import { ProfileManager } from "@/components/profile/profile-manager";

export const metadata: Metadata = { title: "My profile" };

export default async function ProfilePage() {
  const user = await requireAuthPage("/profile");
  const addresses = await db.address.findMany({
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
  });

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="font-display text-3xl font-bold">My profile</h1>
      <p className="mt-1 text-muted">Manage your personal details and saved delivery addresses.</p>
      <div className="mt-6">
        <ProfileManager initialUser={user} initialAddresses={addresses} />
      </div>
    </main>
  );
}
