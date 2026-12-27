import { z } from "zod";
import { pagination } from "@/lib/api";
import { withHours } from "@/server/hours";
import { NextRequest } from "next/server";
import { AttendanceStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { fail, handleError, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { canAccessEmployee, isAdminRole, requirePermission } from "@/lib/auth/permissions";
import { attendanceVisibility } from "@/server/scope";
import { attendanceUpsertSchema } from "@/lib/validations/modules";

import { startOfDayUtc } from "@/lib/timezone";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "attendance.view_own");
    const { searchParams } = request.nextUrl;
    const employeeId = searchParams.get("employeeId") ?? undefined;
    const status = searchParams.get("status") ?? undefined;
    const from = searchParams.get("from") || undefined;
    const to = searchParams.get("to") || undefined;
    const { page, take } = pagination(searchParams);

    const where = {
      ...attendanceVisibility(user),
      companyId: user.companyId,
      ...(employeeId ? { employeeId } : {}),
      ...(status ? { status: z.enum(AttendanceStatus).parse(status) } : {}),
      ...(from || to
        ? {
            date: {
              ...(from ? { gte: startOfDayUtc(new Date(from)) } : {}),
              ...(to ? { lte: startOfDayUtc(new Date(to)) } : {}),
            },
          }
        : {}),
    };

    if (searchParams.get("overtime") === "1") {
      requirePermission(user.role, "payments.manage");
      if (
        !from ||
        !to ||
        !employeeId ||
        Date.parse(to) < Date.parse(from) ||
        Date.parse(to) - Date.parse(from) > 31 * 86400000
      )
        return fail("Zgjidhni punonjësin dhe muajin.");
      const records = await db.attendance.findMany({
        where,
        select: { employeeId: true, date: true, clockIn: true, clockOut: true, totalMinutes: true },
      });
      return ok((await withHours(records, user.companyId, user.timezone)).reduce((sum, r) => sum + r.overtime, 0));
    }
    if (searchParams.has("calendar")) {
      const days = await db.attendance.groupBy({
        by: ["date", "status"],
        where,
        _count: true,
        orderBy: { date: "asc" },
      });
      return ok(days.map((d) => ({ date: d.date, status: d.status, count: d._count })));
    }
    const [items, total] = await Promise.all([
      db.attendance.findMany({
        where,
        omit: { checkInGps: true, checkOutGps: true },
        include: {
          employee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              employeeNumber: true,
            },
          },
        },
        orderBy: { date: "desc" },
        skip: (page - 1) * take,
        take,
      }),
      db.attendance.count({ where }),
    ]);

    return ok({ items: await withHours(items, user.companyId, user.timezone), total, page, take });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "attendance.manage");
    if (!isAdminRole(user.role) && !user.employeeId) throw new Error("FORBIDDEN");
    const body = attendanceUpsertSchema.parse(await request.json());

    const employee = await db.employee.findFirst({
      where: { id: body.employeeId, companyId: user.companyId },
    });
    if (!employee) return fail("Punonjësi nuk u gjet.", 404, "NOT_FOUND");
    if (!canAccessEmployee(user, employee)) return fail("Nuk keni të drejtë.", 403, "FORBIDDEN");

    if (!isAdminRole(user.role) && user.employeeId === employee.id) throw new Error("FORBIDDEN");
    const date = startOfDayUtc(new Date(body.date));
    const clockIn = body.clockIn ? new Date(body.clockIn) : null;
    const clockOut = body.clockOut ? new Date(body.clockOut) : null;
    const totalMinutes =
      clockIn && clockOut ? Math.max(0, Math.round((clockOut.getTime() - clockIn.getTime()) / 60_000)) : null;

    if (
      !Number.isFinite(+date) ||
      (clockIn && !Number.isFinite(+clockIn)) ||
      (clockOut && (!clockIn || !Number.isFinite(+clockOut) || clockOut < clockIn))
    )
      return fail("Kontrolloni datën dhe orarin.");
    return await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Employee" WHERE id = ${employee.id} FOR UPDATE`;
      const select = {
        clockIn: true,
        clockOut: true,
        status: true,
        totalMinutes: true,
        notes: true,
      };
      const before = await tx.attendance.findUnique({
        where: { employeeId_date: { employeeId: employee.id, date } },
        select,
      });
      const created = await tx.attendance.upsert({
        where: { employeeId_date: { employeeId: employee.id, date } },
        create: {
          companyId: user.companyId,
          employeeId: employee.id,
          date,
          clockIn,
          clockOut,
          totalMinutes,
          status: body.status,
          notes: body.notes,
        },
        update: {
          clockIn,
          clockOut,
          totalMinutes,
          status: body.status,
          notes: body.notes,
        },
        omit: { checkInGps: true, checkOutGps: true },
        include: {
          employee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              employeeNumber: true,
            },
          },
        },
      });

      const after = await tx.attendance.findUnique({
        where: { id: created.id },
        select,
      });
      await tx.auditLog.create({
        data: {
          companyId: user.companyId,
          userId: user.id,
          action: "attendance.upserted",
          entity: "Attendance",
          entityId: created.id,
          metadata: JSON.parse(JSON.stringify({ before, after })),
        },
      });
      return ok(created);
    });
  } catch (error) {
    return handleError(error);
  }
}
