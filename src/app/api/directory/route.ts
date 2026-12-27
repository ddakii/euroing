import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { employeeVisibility } from "@/server/scope";
import { ok, handleError } from "@/lib/api";
export async function GET(request: Request) {
  try {
    const u = await requireUser();
    return ok(
      await db.employee.findMany({
        where: new URL(request.url).searchParams.has("contacts")
          ? { companyId: u.companyId, user: { isActive: true, id: { not: u.id } } }
          : employeeVisibility(u),
        select: { id: true, firstName: true, lastName: true, userId: true },
        orderBy: { lastName: "asc" },
      }),
    );
  } catch (e) {
    return handleError(e);
  }
}
