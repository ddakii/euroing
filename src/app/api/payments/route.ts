import { z } from "zod";
import { pagination } from "@/lib/api";
import { payroll } from "@/lib/work";
import { NextRequest } from "next/server";
import { PaymentStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { fail, handleError, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { canAccessEmployee, requirePermission } from "@/lib/auth/permissions";
import { paymentVisibility } from "@/server/scope";
import { paymentCreateSchema } from "@/lib/validations/modules";
import { writeAudit } from "@/lib/audit";
import { notify } from "@/lib/notifications";
import { startOfDayUtc } from "@/lib/timezone";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "payments.view_own");
    const { searchParams } = request.nextUrl;
    const employeeId = searchParams.get("employeeId") ?? undefined;
    const status = searchParams.get("status") ?? undefined;
    const from = searchParams.get("from") || undefined;
    const to = searchParams.get("to") || undefined;
    const { page, take } = pagination(searchParams);

    const where = {
      AND: [paymentVisibility(user)],
      ...(employeeId ? { employeeId } : {}),
      ...(status ? { status: z.enum(PaymentStatus).parse(status) } : {}),
      ...(from || to
        ? {
            paymentDate: {
              ...(from ? { gte: startOfDayUtc(new Date(from)) } : {}),
              ...(to ? { lte: new Date(Date.parse(to) + 86399999) } : {}),
            },
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      db.payment.findMany({
        where,
        include: { employee: { select: { id: true, firstName: true, lastName: true, employeeNumber: true } } },
        orderBy: { paymentDate: "desc" },
        skip: (page - 1) * take,
        take,
      }),
      db.payment.count({ where }),
    ]);

    if (searchParams.get("summary") === "1") {
      const now = new Date();
      const month = (offset: number) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1));
      const sum = async (status: "PAID" | "PENDING", offset?: number) =>
        (
          await db.payment.aggregate({
            where: {
              ...where,
              status,
              ...(offset === undefined ? {} : { paymentDate: { gte: month(offset), lt: month(offset + 1) } }),
            },
            _sum: { netCents: true },
          })
        )._sum.netCents ?? 0;
      const [paid, pending, current, last] = await Promise.all([
        sum("PAID"),
        sum("PENDING"),
        sum("PAID", 0),
        sum("PAID", -1),
      ]);
      return ok({ items, total, page, take, summary: { paid, pending, current, last } });
    }
    return ok({ items, total, page, take });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "payments.manage");
    const body = paymentCreateSchema.parse(await request.json());

    const employee = await db.employee.findFirst({
      where: { id: body.employeeId, companyId: user.companyId },
      include: { user: { select: { id: true } } },
    });
    if (!employee) return fail("Punonjësi nuk u gjet.", 404, "NOT_FOUND");
    if (!canAccessEmployee(user, employee)) return fail("Nuk keni të drejtë.", 403, "FORBIDDEN");

    const deduction = body.deductionCents ?? 0;
    const rate =
      body.overtimeRateCents ??
      (await db.company.findUniqueOrThrow({ where: { id: user.companyId } })).overtimeRateCents;
    const { net: netCents, gross } = payroll(body.grossCents, body.bonusCents, body.overtimeMinutes, rate, deduction);
    if (deduction < 0 || netCents < 0 || (body.netCents !== undefined && body.netCents !== netCents))
      return fail("Kontrolloni zbritjet dhe pagën neto.", 422);

    const created = await db.payment.create({
      data: {
        companyId: user.companyId,
        employeeId: employee.id,
        payPeriod: body.payPeriod,
        paymentDate: new Date(body.paymentDate),
        grossCents: gross,
        baseCents: body.grossCents,
        bonusCents: body.bonusCents,
        overtimeMinutes: body.overtimeMinutes,
        overtimeRateCents: rate,
        deductionCents: deduction,
        netCents,
        status: body.status ?? "PENDING",
        reference: body.reference,
        notes: body.notes,
        createdById: user.id,
      },
      include: { employee: { select: { id: true, firstName: true, lastName: true, employeeNumber: true } } },
    });

    await writeAudit({
      companyId: user.companyId,
      userId: user.id,
      action: "payment.created",
      entity: "Payment",
      entityId: created.id,
      ip: request.headers.get("x-forwarded-for"),
    });

    await notify({
      companyId: user.companyId,
      userId: employee.user.id,
      type: "PAYMENT_ADDED",
      title: "Pagesë e re",
      body: `Është shtuar një pagesë për periudhën ${created.payPeriod}.`,
      link: "/payments",
    });

    return ok(created, 201);
  } catch (error) {
    return handleError(error);
  }
}
