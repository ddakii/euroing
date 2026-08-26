import { db } from "@/lib/db";
import { handleError, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";

export async function GET() {
  try {
    const user = await requireUser();
    const items = await db.department.findMany({
      where: { companyId: user.companyId },
      orderBy: { name: "asc" },
    });
    return ok(items);
  } catch (error) {
    return handleError(error);
  }
}
