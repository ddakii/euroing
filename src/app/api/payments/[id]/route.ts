import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { fail, handleError, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { paymentVisibility } from "@/server/scope";
import { paymentUpdateSchema } from "@/lib/validations/modules";
import { writeAudit } from "@/lib/audit";
import { notify } from "@/lib/notifications";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, ctx: Ctx) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "payments.manage");
    const { id } = await ctx.params;
    const body = paymentUpdateSchema.parse(await request.json());

    const existing = await db.payment.findFirst({
      where: { id, ...paymentVisibility(user) },
      include: { employee: { include: { user: { select: { id: true } } } } },
    });
    if (!existing) return fail("Nuk u gjet.", 404, "NOT_FOUND");

    const grossCents = body.grossCents ?? existing.grossCents;
    const deductionCents = body.deductionCents ?? existing.deductionCents;
    const changed = body.grossCents !== undefined || body.deductionCents !== undefined;
    const netCents = changed ? grossCents - deductionCents : existing.netCents;
    const baseCents = existing.baseCents === null ? null : existing.baseCents + grossCents - existing.grossCents;
    if (
      grossCents < 0 ||
      deductionCents < 0 ||
      netCents < 0 ||
      (baseCents ?? 0) < 0 ||
      (body.netCents !== undefined && body.netCents !== netCents)
    )
      return fail("Kontrolloni shumat.", 422);

    const updated = await db.payment.update({
      where: { id },
      data: {
        payPeriod: body.payPeriod,
        paymentDate: body.paymentDate ? new Date(body.paymentDate) : undefined,
        grossCents,
        deductionCents,
        netCents,
        baseCents,
        status: body.status,
        reference: body.reference,
        notes: body.notes,
      },
      include: { employee: { select: { id: true, firstName: true, lastName: true, employeeNumber: true } } },
    });

    await writeAudit({
      companyId: user.companyId,
      userId: user.id,
      action: body.status === "PAID" ? "payment.marked_paid" : "payment.updated",
      entity: "Payment",
      entityId: id,
      ip: request.headers.get("x-forwarded-for"),
    });

    if (body.status === "PAID" && existing.status !== "PAID") {
      await notify({
        companyId: user.companyId,
        userId: existing.employee.user.id,
        type: "PAYMENT_ADDED",
        title: "Pagesa u shënua si e paguar",
        body: `Pagesa për periudhën ${updated.payPeriod} është paguar.`,
        link: "/payments",
      });
    }

    return ok(updated);
  } catch (error) {
    return handleError(error);
  }
}
