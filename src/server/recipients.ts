import type { Role } from "@prisma/client";
import { db } from "@/lib/db";

export async function companyUsersByRoles(companyId: string, roles: Role[]) {
  return db.user.findMany({
    where: { companyId, isActive: true, role: { in: roles } },
    select: { id: true, email: true },
  });
}

export async function companyManagerIds(companyId: string) {
  const users = await companyUsersByRoles(companyId, ["SUPER_ADMIN", "ADMIN", "MANAGER"]);
  return users.map((u) => u.id);
}
