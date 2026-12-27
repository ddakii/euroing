import { z } from "zod";
import { pagination } from "@/lib/api";
import { NextRequest } from "next/server";
import { ApprovalStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { fail, handleError, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { canAccessEmployee, requirePermission } from "@/lib/auth/permissions";
import { employeeVisibility, timeOffVisibility } from "@/server/scope";
import { timeOffCreateSchema, timeOffReviewSchema } from "@/lib/validations/modules";
import { writeAudit } from "@/lib/audit";
import { notify } from "@/lib/notifications";
import { daysBetween } from "@/lib/utils";
import { startOfDayUtc } from "@/lib/timezone";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "timeoff.view_own");
    const { searchParams } = request.nextUrl;
    const employeeId = searchParams.get("employeeId") ?? undefined;
    const status = searchParams.get("status") ?? undefined;
    const { page, take } = pagination(searchParams);

    const where = {
      ...timeOffVisibility(user),
      ...(employeeId ? { employeeId } : {}),
      ...(status ? { status: z.enum(ApprovalStatus).parse(status) } : {}),
    };

    const [items, total, balances] = await Promise.all([
      db.timeOffRequest.findMany({
        where,
        include: {
          employee: { select: { id: true, firstName: true, lastName: true, employeeNumber: true, departmentId: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * take,
        take,
      }),
      db.timeOffRequest.count({ where }),
      user.employeeId
        ? db.timeOffBalance.findMany({
            where: { employeeId: user.employeeId, year: new Date().getUTCFullYear() },
          })
        : Promise.resolve([]),
    ]);

    const pending = items.filter((r) => r.status === "PENDING");
    const shifts = pending.length
      ? await db.workShift.findMany({
          where: {
            kind: "SHIFT",
            employee: employeeVisibility(user),
            OR: pending.map((r) => ({ employeeId: r.employeeId, date: { gte: r.startDate, lte: r.endDate } })),
          },
        })
      : [];
    const departments = pending.flatMap((r) => (r.employee.departmentId ? [r.employee.departmentId] : []));
    const absences =
      user.role !== "EMPLOYEE" && departments.length
        ? await db.timeOffRequest.findMany({
            where: {
              ...timeOffVisibility(user),
              status: "APPROVED",
              employee: { ...employeeVisibility(user), departmentId: { in: departments } },
              OR: pending.map((r) => ({ startDate: { lte: r.endDate }, endDate: { gte: r.startDate } })),
            },
            select: { employeeId: true, startDate: true, endDate: true, employee: { select: { departmentId: true } } },
          })
        : [];
    return ok({
      items: items.map((r) => ({
        ...r,
        teamOverlap:
          r.status === "PENDING" &&
          absences.some(
            (a) =>
              a.employeeId !== r.employeeId &&
              a.employee.departmentId === r.employee.departmentId &&
              a.startDate <= r.endDate &&
              a.endDate >= r.startDate,
          ),
        overlap: shifts.some((s) => s.employeeId === r.employeeId && s.date >= r.startDate && s.date <= r.endDate),
        canReview: r.employeeId !== user.employeeId,
      })),
      total,
      page,
      take,
      balances,
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "timeoff.view_own");
    const body = timeOffCreateSchema.parse(await request.json());
    const employeeId = body.employeeId ?? user.employeeId;
    if (!employeeId) return fail("Punonjësi mungon.");

    const employee = await db.employee.findFirst({
      where: { id: employeeId, companyId: user.companyId },
      include: { user: { select: { id: true } } },
    });
    if (!employee) return fail("Punonjësi nuk u gjet.", 404, "NOT_FOUND");
    if (!canAccessEmployee(user, employee)) return fail("Nuk keni të drejtë.", 403, "FORBIDDEN");

    const startDate = startOfDayUtc(new Date(body.startDate));
    const endDate = startOfDayUtc(new Date(body.endDate));
    if (endDate < startDate) return fail("Data e mbarimit duhet të jetë pas fillimit.");
    const days = daysBetween(startDate, endDate);

    if (days > 366) return fail("Maksimumi 366 ditë për kërkesë.", 422);
    const created = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Employee" WHERE id = ${employee.id} FOR UPDATE`;
      if (
        await tx.timeOffRequest.findFirst({
          where: {
            companyId: user.companyId,
            employeeId,
            startDate: { lte: endDate },
            endDate: { gte: startDate },
            status: { in: ["APPROVED", "PENDING"] },
          },
        })
      )
        return null;
      return tx.timeOffRequest.create({
        data: {
          companyId: user.companyId,
          employeeId: employee.id,
          type: body.type,
          startDate,
          endDate,
          days,
          reason: body.reason,
          attachmentKey: body.attachmentKey,
        },
        include: { employee: { select: { id: true, firstName: true, lastName: true, employeeNumber: true } } },
      });
    });
    if (!created) return fail("Kjo periudhë mbivendoset me një leje ekzistuese.", 409);

    await writeAudit({
      companyId: user.companyId,
      userId: user.id,
      action: "timeoff.created",
      entity: "TimeOffRequest",
      entityId: created.id,
      ip: request.headers.get("x-forwarded-for"),
    });

    return ok(created, 201);
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "timeoff.approve");
    const body = timeOffReviewSchema.parse(await request.json());

    const existing = await db.timeOffRequest.findFirst({
      where: { id: body.id, ...timeOffVisibility(user) },
      include: { employee: { include: { user: { select: { id: true } } } } },
    });
    if (!existing) return fail("Nuk u gjet.", 404, "NOT_FOUND");
    if (existing.status !== "PENDING") return fail("Kërkesa është shqyrtuar tashmë.");

    if (existing.employeeId === user.employeeId) throw new Error("FORBIDDEN");
    const company = await db.company.findUniqueOrThrow({ where: { id: user.companyId } });
    const updated = await db.$transaction(async (tx) => {
      const row = await tx.timeOffRequest.update({
        where: { id: existing.id, status: "PENDING" },
        data: {
          status: body.status,
          reviewedById: user.id,
          reviewedAt: new Date(),
          reviewNote: body.reviewNote,
        },
        include: { employee: { select: { id: true, firstName: true, lastName: true, employeeNumber: true } } },
      });

      if (body.status === "APPROVED") {
        for (let year = existing.startDate.getUTCFullYear(); year <= existing.endDate.getUTCFullYear(); year++) {
          const start = new Date(Math.max(+existing.startDate, Date.UTC(year, 0, 1)));
          const end = new Date(Math.min(+existing.endDate, Date.UTC(year, 11, 31)));
          const used = daysBetween(start, end);
          await tx.timeOffBalance.upsert({
            where: { employeeId_year_type: { employeeId: existing.employeeId, year, type: existing.type } },
            create: {
              companyId: user.companyId,
              employeeId: existing.employeeId,
              year,
              type: existing.type,
              allowance: existing.type === "VACATION" ? company.vacationAllowanceDays : 0,
              used,
            },
            update: { used: { increment: used } },
          });
        }
      }

      return row;
    });

    await writeAudit({
      companyId: user.companyId,
      userId: user.id,
      action: `timeoff.${body.status.toLowerCase()}`,
      entity: "TimeOffRequest",
      entityId: existing.id,
      ip: request.headers.get("x-forwarded-for"),
    });

    const approved = body.status === "APPROVED";
    await notify({
      companyId: user.companyId,
      userId: existing.employee.user.id,
      type: "VACATION_APPROVAL",
      title: approved ? "Leja u aprovua" : "Leja u refuzua",
      body: approved
        ? `Kërkesa juaj për ${existing.days} ditë u aprovua.`
        : `Kërkesa juaj për leje u refuzua.${body.reviewNote ? ` ${body.reviewNote}` : ""}`,
      link: "/time-off",
    });

    return ok(updated);
  } catch (error) {
    return handleError(error);
  }
}
