import { requireRolePage } from "@/lib/auth/guards";
import { AdminNav } from "@/components/admin/admin-nav";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireRolePage("ADMIN", "/admin");

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand">Admin Console</p>
          <p className="text-xs text-muted">Signed in as {admin.name} ({admin.email})</p>
        </div>
      </div>
      <AdminNav />
      <div className="mt-6">{children}</div>
    </div>
  );
}
