import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { parseJson, route } from "@/lib/api";
import { requireAuth } from "@/lib/auth/guards";
import { addressSchema } from "@/lib/validation/profile";

export const POST = route(async (req) => {
  const user = await requireAuth();
  const input = await parseJson(req, addressSchema);

  const address = await db.address.create({
    data: {
      ...input,
      userId: user.id,
      isSaved: true,
    },
  });

  return NextResponse.json({ data: { address } }, { status: 201 });
});
