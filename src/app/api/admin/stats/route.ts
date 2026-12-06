import { ok, route } from "@/lib/api";
import { requireRole } from "@/lib/auth/guards";
import { getAdminStats } from "@/lib/data/admin";

/** Admin-only summary metrics. Re-checks role from PostgreSQL on every request via requireRole. */
export const GET = route(async () => {
  await requireRole("ADMIN");
  const stats = await getAdminStats();
  return ok(stats);
});
