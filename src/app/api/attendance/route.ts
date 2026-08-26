import { NextRequest } from "next/server";
import type { AttendanceStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { fail, handleError, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { canAccessEmployee, hasPermission, requirePermission } from "@/lib/auth/permissions";
import { attendanceVisibility } from "@/server/scope";
import { attendanceUpsertSchema } from "@/lib/validations/modules";
import { writeAudit } from "@/lib/audit";
import { startOfDayUtc } from "@/lib/timezone";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "attendance.view_own");
    const { searchParams } = request.nextUrl;
    const employeeId = searchParams.get("employeeId") ?? undefined;
    const status = searchParams.get("status") ?? undefined;
    const from = searchParams.get("from") ?? undefined;
    const to = searchParams.get("to") ?? undefined;
    const page = Math.max(1, Number(searchParams.get("page") ?? 1));
    const take = Math.min(100, Math.max(1, Number(searchParams.get("take") ?? 20)));

    const where = {
      ...attendanceVisibility(user),
      ...(employeeId ? { employeeId } : {}),
      ...(status ? { status: status as AttendanceStatus } : {}),
      ...(from || to
        ? {
            date: {
              ...(from ? { gte: startOfDayUtc(new Date(from)) } : {}),
              ...(to ? { lte: startOfDayUtc(new Date(to)) } : {}),
            },
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      db.attendance.findMany({
        where,
        include: { employee: { select: { id: true, firstName: true, lastName: true, employeeNumber: true } } },
        orderBy: { date: "desc" },
        skip: (page - 1) * take,
        take,
      }),
      db.attendance.count({ where }),
    ]);

    return ok({ items, total, page, take });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const body = attendanceUpsertSchema.parse(await request.json());

    const employee = await db.employee.findFirst({
      where: { id: body.employeeId, companyId: user.companyId },
    });
    if (!employee) return fail("Punonjësi nuk u gjet.", 404, "NOT_FOUND");
    if (!canAccessEmployee(user, employee)) return fail("Nuk keni të drejtë.", 403, "FORBIDDEN");

    const isOwn = user.employeeId === employee.id;
    if (!isOwn) requirePermission(user.role, "attendance.manage");
    else if (!hasPermission(user.role, "attendance.view_own")) throw new Error("FORBIDDEN");

    const date = startOfDayUtc(new Date(body.date));
    const clockIn = body.clockIn ? new Date(body.clockIn) : null;
    const clockOut = body.clockOut ? new Date(body.clockOut) : null;
    const totalMinutes =
      clockIn && clockOut ? Math.max(0, Math.round((clockOut.getTime() - clockIn.getTime()) / 60_000)) : null;

    const created = await db.attendance.upsert({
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
      include: { employee: { select: { id: true, firstName: true, lastName: true, employeeNumber: true } } },
    });

    await writeAudit({
      companyId: user.companyId,
      userId: user.id,
      action: "attendance.upserted",
      entity: "Attendance",
      entityId: created.id,
      ip: request.headers.get("x-forwarded-for"),
    });

    return ok(created);
  } catch (error) {
    return handleError(error);
  }
}
