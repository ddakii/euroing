import { getSessionUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { fail, ok } from "@/lib/api";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return fail("Duhet të identifikoheni.", 401, "UNAUTHORIZED");

  const unread = await db.notification.count({
    where: { userId: user.id, readAt: null },
  });

  return ok({ ...user, unread });
}
