import { NextRequest } from "next/server";
import { destroySession, getSessionUser } from "@/lib/auth/session";
import { writeAudit } from "@/lib/audit";
import { ok } from "@/lib/api";

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  await destroySession();
  if (user) {
    await writeAudit({
      companyId: user.companyId,
      userId: user.id,
      action: "auth.logout",
      entity: "User",
      entityId: user.id,
      ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim(),
    });
  }
  return ok({ success: true });
}
