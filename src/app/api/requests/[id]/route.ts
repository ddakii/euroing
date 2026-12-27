import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { fail, handleError, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { requestVisibility } from "@/server/scope";
import { requestUpdateSchema } from "@/lib/validations/modules";
import { writeAudit } from "@/lib/audit";
import { notify } from "@/lib/notifications";

type Ctx = { params: Promise<{ id: string }> };

const STATUS_LABEL: Record<string, string> = {
  OPEN: "Hapur",
  IN_REVIEW: "Në shqyrtim",
  APPROVED: "Aprovuar",
  REJECTED: "Refuzuar",
  COMPLETED: "Përfunduar",
  CANCELLED: "Anuluar",
};

export async function GET(_request: NextRequest, ctx: Ctx) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "requests.view_own");
    const { id } = await ctx.params;

    const item = await db.generalRequest.findFirst({
      where: { id, ...requestVisibility(user) },
      include: {
        employee: { select: { id: true, firstName: true, lastName: true, employeeNumber: true } },
        inventoryItem: { select: { id: true, name: true, itemNumber: true } },
        events: {
          include: {
            actor: { select: { id: true, email: true, employee: { select: { firstName: true, lastName: true } } } },
          },
          orderBy: { createdAt: "asc" },
        },
      },
    });
    if (!item) return fail("Nuk u gjet.", 404, "NOT_FOUND");
    return ok({ ...item, canReview: item.employeeId !== user.employeeId });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: NextRequest, ctx: Ctx) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "requests.approve");
    const { id } = await ctx.params;
    const body = requestUpdateSchema.parse(await request.json());

    const existing = await db.generalRequest.findFirst({
      where: { id, ...requestVisibility(user) },
      include: { employee: { include: { user: { select: { id: true } } } } },
    });
    if (!existing) return fail("Nuk u gjet.", 404, "NOT_FOUND");

    if (existing.employeeId === user.employeeId) throw new Error("FORBIDDEN");
    const updated = await db.generalRequest.update({
      where: { id },
      data: {
        status: body.status,
        reviewedById: user.id,
        reviewedAt: new Date(),
        reviewNote: body.reviewNote,
        events: {
          create: {
            actorId: user.id,
            action: body.status.toLowerCase(),
            note: body.reviewNote ?? `Statusi u ndryshua në ${STATUS_LABEL[body.status] ?? body.status}.`,
          },
        },
      },
      include: {
        employee: { select: { id: true, firstName: true, lastName: true, employeeNumber: true } },
        inventoryItem: { select: { id: true, name: true, itemNumber: true } },
        events: {
          include: {
            actor: { select: { id: true, email: true, employee: { select: { firstName: true, lastName: true } } } },
          },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    await writeAudit({
      companyId: user.companyId,
      userId: user.id,
      action: "request.status",
      entity: "GeneralRequest",
      entityId: id,
      metadata: { status: body.status },
      ip: request.headers.get("x-forwarded-for"),
    });

    await notify({
      companyId: user.companyId,
      userId: existing.employee.user.id,
      type: "REQUEST_UPDATE",
      title: "Përditësim i kërkesës",
      body: `Kërkesa «${existing.title}» tani është: ${STATUS_LABEL[body.status] ?? body.status}.`,
      link: `/requests/${id}`,
    });

    return ok(updated);
  } catch (error) {
    return handleError(error);
  }
}
