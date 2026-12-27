import { z } from "zod";
import { db } from "@/lib/db";
import { employeeVisibility } from "@/server/scope";
import { requireUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { fail, handleError, ok } from "@/lib/api";
import { dayMs } from "@/lib/work";

const time = z.iso.time({ precision: -1 }).transform((s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3)));
const input = z.object({
  date: z.iso.date(),
  start: time,
  end: time,
  kind: z.enum(["SHIFT", "AVAILABLE", "UNAVAILABLE", "CANCELLED"]),
  target: z.string().max(100),
  repeat: z.coerce.number().int().min(1).max(26),
});
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const { date, start, end, kind, target, repeat } = input.parse(Object.fromEntries(await request.formData()));
    const assigning = kind === "SHIFT" || kind === "CANCELLED";
    if (assigning) requirePermission(user.role, "attendance.manage");
    if (!assigning && !user.employeeId) throw new Error("FORBIDDEN");
    if (kind === "SHIFT" && start >= end) return fail("Fundi i turnit duhet të jetë pas fillimit, në të njëjtën ditë.");
    const dates = Array.from({ length: repeat }, (_, i) => new Date(Date.parse(date) + 7 * dayMs * i));
    return await db.$transaction(
      async (tx) => {
        const staff = await tx.employee.findMany({
          where: {
            AND: [
              employeeVisibility(user),
              assigning
                ? target.startsWith("dept:")
                  ? { departmentId: target.slice(5), status: "ACTIVE" }
                  : { id: target }
                : { id: user.employeeId! },
            ],
          },
          select: { id: true, firstName: true, lastName: true },
        });
        if (!staff.length) throw new Error("NOT_FOUND");
        const ids = staff.map((e) => e.id);
        const existing = await tx.workShift.findMany({ where: { employeeId: { in: ids }, date: { in: dates } } });
        if (kind === "CANCELLED") {
          const cancelled = await tx.workShift.updateMany({
            where: { employeeId: { in: ids }, date: { in: dates }, kind: "SHIFT" },
            data: { kind: "CANCELLED", createdById: user.id },
          });
          if (!cancelled.count) return fail("Nuk ka turn për të anuluar.", 409);
        } else {
          const conflict = existing.find((s) => s.kind === "SHIFT" || (kind === "SHIFT" && s.kind === "UNAVAILABLE"));
          if (conflict)
            return fail("Konflikt me një turn ose mungesë më " + conflict.date.toISOString().slice(0, 10), 409);
          if (
            kind === "SHIFT" &&
            (await tx.timeOffRequest.findFirst({
              where: {
                companyId: user.companyId,
                employeeId: { in: ids },
                status: "APPROVED",
                OR: dates.map((d) => ({ startDate: { lte: d }, endDate: { gte: d } })),
              },
            }))
          )
            return fail("Ka leje të miratuar në këtë interval.", 409);
          const data = { kind, startMinute: start, endMinute: end, createdById: user.id };
          if (existing.length)
            await tx.workShift.updateMany({ where: { id: { in: existing.map((s) => s.id) } }, data });
          const pending = ids.flatMap((employeeId) =>
            dates
              .filter((d) => !existing.some((e) => e.employeeId === employeeId && +e.date === +d))
              .map((date) => ({ ...data, employeeId, date })),
          );
          if (pending.length) await tx.workShift.createMany({ data: pending });
        }
        await tx.auditLog.create({
          data: {
            companyId: user.companyId,
            userId: user.id,
            action: "schedule." + kind,
            entity: "WorkShift",
            entityId: ids[0],
            metadata: { ids, date, repeat, start, end },
          },
        });
        return ok({ count: ids.length });
      },
      { isolationLevel: "Serializable" },
    );
  } catch (e) {
    return handleError(e);
  }
}
