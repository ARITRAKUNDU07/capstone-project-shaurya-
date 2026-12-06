import type { Metadata } from "next";
import { db } from "@/lib/db";
import { OrderStatus } from "@/generated/prisma/client";
import { requireRolePage } from "@/lib/auth/guards";
import { formatINR } from "@/lib/money";

export const metadata: Metadata = { title: "Users · Admin" };

const dateFmt = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeZone: "Asia/Kolkata",
});

export default async function AdminUsersPage() {
  await requireRolePage("ADMIN", "/admin/users");

  const users = await db.user.findMany({
    orderBy: [{ role: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
      orders: { select: { status: true, totalPaise: true } },
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Users</h1>
        <p className="mt-1 text-sm text-muted">
          Registered store accounts ({users.length} total). Passwords and hashes are never loaded or exposed.
        </p>
      </div>

      <div className="overflow-x-auto rounded-3xl border border-line bg-card">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="border-b border-line bg-paper text-xs font-bold uppercase tracking-wider text-muted">
            <tr>
              <th scope="col" className="px-5 py-3.5">
                Name &amp; email
              </th>
              <th scope="col" className="px-5 py-3.5">
                Role
              </th>
              <th scope="col" className="px-5 py-3.5">
                Joined
              </th>
              <th scope="col" className="px-5 py-3.5 text-right">
                Orders
              </th>
              <th scope="col" className="px-5 py-3.5 text-right">
                Net spend
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {users.map((u) => {
              const netSpend = u.orders
                .filter((o) => o.status !== OrderStatus.CANCELLED)
                .reduce((s, o) => s + o.totalPaise, 0);

              return (
                <tr key={u.id} data-testid="admin-user-row">
                  <td className="px-5 py-4">
                    <p className="font-semibold text-ink">{u.name}</p>
                    <p className="text-xs text-muted">{u.email}</p>
                  </td>
                  <td className="px-5 py-4">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider ${
                        u.role === "ADMIN" ? "bg-brand text-white" : "border border-line bg-paper text-muted"
                      }`}
                    >
                      {u.role}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-muted">{dateFmt.format(u.createdAt)}</td>
                  <td className="px-5 py-4 text-right font-semibold">{u.orders.length}</td>
                  <td className="px-5 py-4 text-right font-semibold">{formatINR(netSpend)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
