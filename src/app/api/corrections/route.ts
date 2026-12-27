import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { employeeVisibility } from "@/server/scope";
import { ok, fail, handleError } from "@/lib/api";
import { notify } from "@/lib/notifications";
import { toCompanyDate } from "@/lib/timezone";
import { workMetrics } from "@/lib/work";

export async function POST(request: Request) {
  try {
    const u = await requireUser();
    const { companyId, employeeId } = u;
    const input = Object.fromEntries(await request.formData());
    if (input.id) {
      requirePermission(u.role, "attendance.manage");
      const { id, status } = z.object({ id: z.string().min(1), status: z.enum(["APPROVED", "REJECTED"]) }).parse(input);
      const reviewed = await db.$transaction(
        async (tx) => {
          const row = await tx.attendanceCorrection.findFirst({
            where: { id, status: "PENDING", employee: employeeVisibility(u) },
            include: { employee: { select: { userId: true } } },
          });
          if (!row || row.employeeId === employeeId) throw new Error("FORBIDDEN");
          const { date, clockIn, clockOut } = row;
          const where = { employeeId_date: { employeeId: row.employeeId, date } };
          const before = await tx.attendance.findUnique({
            where,
            select: { clockIn: true, clockOut: true, status: true, updatedAt: true },
          });
          if (status === "APPROVED") {
            if (before && before.updatedAt > row.createdAt) throw new Error("STALE");
            const shift = await tx.workShift.findUnique({ where });
            const late =
              shift?.kind === "SHIFT" &&
              workMetrics({ clockIn, clockOut, totalMinutes: null }, shift, 0, u.timezone).late;
            const values = {
              clockIn,
              clockOut,
              totalMinutes: Math.round((+clockOut - +clockIn) / 60000),
              status: late ? ("LATE" as const) : ("PRESENT" as const),
            };
            await tx.attendance.upsert({
              where,
              create: { companyId, date, employeeId: row.employeeId, ...values },
              update: values,
            });
          }
          await tx.attendanceCorrection.update({
            where: { id, status: "PENDING" },
            data: { status, reviewedAt: new Date(), reviewedById: u.id },
          });
          await tx.auditLog.create({
            data: {
              companyId,
              userId: u.id,
              entity: "AttendanceCorrection",
              entityId: id,
              action: "correction." + status,
              metadata: JSON.parse(JSON.stringify({ before, clockIn, clockOut })),
            },
          });
          return row;
        },
        { isolationLevel: "Serializable" },
      );
      await notify({
        companyId,
        userId: reviewed.employee.userId,
        type: "REQUEST_UPDATE",
        title: "Korrigjimi i prezencës",
        body: status === "APPROVED" ? "U miratua" : "U refuzua",
        link: "/attendance",
      });
      return ok({ status });
    }
    if (!employeeId) throw new Error("FORBIDDEN");
    const { start, end, reason } = z
      .object({ start: z.iso.datetime(), end: z.iso.datetime(), reason: z.string().trim().min(3).max(600) })
      .parse(input);
    const clockIn = new Date(start),
      clockOut = new Date(end);
    const date = new Date(toCompanyDate(clockIn, u.timezone));
    if (clockOut <= clockIn || clockOut > new Date() || +clockOut - +clockIn > 86400000)
      return fail("Kontrolloni orarin. Kohëzgjatja maksimale është 24 orë.");
    return await db.$transaction(
      async (tx) => {
        if (await tx.attendanceCorrection.findFirst({ where: { employeeId, date, status: "PENDING" } }))
          return fail("Ka një kërkesë në pritje për këtë datë.", 409);
        return ok(await tx.attendanceCorrection.create({ data: { employeeId, date, reason, clockIn, clockOut } }), 201);
      },
      { isolationLevel: "Serializable" },
    );
  } catch (e) {
    if (e instanceof Error && e.message === "STALE")
      return fail("Prezenca është ndryshuar pas kërkesës. Kërkoni një korrigjim të ri.", 409);
    return handleError(e);
  }
}
