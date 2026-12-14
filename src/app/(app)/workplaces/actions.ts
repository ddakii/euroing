"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { isAdminRole } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { coordinates } from "@/lib/geofence";

const schema = coordinates.extend({
  id: z.string(),
  name: z.string().trim().min(1).max(150),
  address: z.string().trim().min(1).max(300),
  radius: z.number().positive(),
  active: z.boolean(),
  requireCheckout: z.boolean(),
  workers: z.array(z.string()),
  remove: z.boolean(),
});
export async function saveSite(input: unknown) {
  const { companyId, role } = await requireUser();
  if (!isAdminRole(role)) throw new Error("FORBIDDEN");
  const result = schema.safeParse(input);
  if (!result.success)
    return "Kontrolloni emrin, adresën, koordinatat dhe rrezen.";
  const { id, workers, remove, ...fields } = result.data;
  await db.$transaction(async (tx) => {
    const site = id
      ? await tx.workplace.update({
          where: { id, companyId, deletedAt: null },
          data: remove ? { active: false, deletedAt: new Date() } : fields,
        })
      : await tx.workplace.create({ data: { companyId, ...fields } });
    await tx.employee.updateMany({
      where: { companyId, workplaceId: site.id },
      data: { workplaceId: null },
    });
    if (!remove) {
      const assigned = await tx.employee.updateMany({
        where: { companyId, id: { in: workers } },
        data: { workplaceId: site.id },
      });
      if (assigned.count !== workers.length) throw new Error("FORBIDDEN");
    }
  });
  revalidatePath("/workplaces");
  return null;
}
