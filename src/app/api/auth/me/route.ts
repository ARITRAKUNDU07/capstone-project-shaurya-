import { ok, route } from "@/lib/api";
import { requireAuth } from "@/lib/auth/guards";

/** Returns the logged-in user (401 for guests). */
export const GET = route(async () => {
  const user = await requireAuth();
  return ok({ user });
});
