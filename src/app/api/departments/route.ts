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

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
export async function POST(request: Request) {
  try {
    const u = await requireUser();
    requirePermission(u.role, "employees.manage");
    const { name, id } = z
      .object({ name: z.string().trim().min(1).max(90), id: z.string().optional() })
      .parse(await request.json());
    const companyId = u.companyId;
    return ok(
      id
        ? await db.department.update({ where: { id, companyId }, data: { name } })
        : await db.department.create({ data: { companyId, name } }),
    );
  } catch (e) {
    return handleError(e);
  }
}
