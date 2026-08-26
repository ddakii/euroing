import { NextRequest } from "next/server";
import type { ApprovalStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { fail, handleError, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { canAccessEmployee, requirePermission } from "@/lib/auth/permissions";
import { timeOffVisibility } from "@/server/scope";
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
    const page = Math.max(1, Number(searchParams.get("page") ?? 1));
    const take = Math.min(100, Math.max(1, Number(searchParams.get("take") ?? 20)));

    const where = {
      ...timeOffVisibility(user),
      ...(employeeId ? { employeeId } : {}),
      ...(status ? { status: status as ApprovalStatus } : {}),
    };

    const [items, total, balances] = await Promise.all([
      db.timeOffRequest.findMany({
        where,
        include: { employee: { select: { id: true, firstName: true, lastName: true, employeeNumber: true } } },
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

    return ok({ items, total, page, take, balances });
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

    const created = await db.timeOffRequest.create({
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

    const updated = await db.$transaction(async (tx) => {
      const row = await tx.timeOffRequest.update({
        where: { id: existing.id },
        data: {
          status: body.status,
          reviewedById: user.id,
          reviewedAt: new Date(),
          reviewNote: body.reviewNote,
        },
        include: { employee: { select: { id: true, firstName: true, lastName: true, employeeNumber: true } } },
      });

      if (body.status === "APPROVED") {
        const year = existing.startDate.getUTCFullYear();
        await tx.timeOffBalance.upsert({
          where: { employeeId_year_type: { employeeId: existing.employeeId, year, type: existing.type } },
          create: {
            companyId: user.companyId,
            employeeId: existing.employeeId,
            year,
            type: existing.type,
            allowance: existing.type === "VACATION" ? 20 : 0,
            used: existing.days,
          },
          update: { used: { increment: existing.days } },
        });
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
