import { db } from "@/lib/db";
import { ok, parseJson, route } from "@/lib/api";
import { publicUserSelect, requireAuth } from "@/lib/auth/guards";
import { updateProfileSchema } from "@/lib/validation/profile";

export const GET = route(async () => {
  const user = await requireAuth();
  const addresses = await db.address.findMany({
    where: { userId: user.id, isSaved: true },
    orderBy: { createdAt: "desc" },
  });
  return ok({ user, addresses });
});

/**
 * Updates only the authenticated user's own profile (`where: { id: user.id }`).
 * Unknown fields such as `role`, `id`, or `email` are stripped by `updateProfileSchema`.
 */
export const PATCH = route(async (req) => {
  const user = await requireAuth();
  const input = await parseJson(req, updateProfileSchema);

  const updated = await db.user.update({
    where: { id: user.id },
    data: { name: input.name },
    select: publicUserSelect,
  });

  return ok({ user: updated });
});
