import { z } from "zod";
import { pagination } from "@/lib/api";
import { NextRequest } from "next/server";
import { GeneralRequestStatus, GeneralRequestType } from "@prisma/client";
import { db } from "@/lib/db";
import { fail, handleError, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { requestVisibility } from "@/server/scope";
import { requestCreateSchema } from "@/lib/validations/modules";
import { writeAudit } from "@/lib/audit";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "requests.view_own");
    const { searchParams } = request.nextUrl;
    const employeeId = searchParams.get("employeeId") ?? undefined;
    const status = searchParams.get("status") ?? undefined;
    const type = searchParams.get("type") ?? undefined;
    const { page, take } = pagination(searchParams);

    const where = {
      ...requestVisibility(user),
      ...(employeeId ? { employeeId } : {}),
      ...(status ? { status: z.enum(GeneralRequestStatus).parse(status) } : {}),
      ...(type ? { type: z.enum(GeneralRequestType).parse(type) } : {}),
    };

    const [items, total] = await Promise.all([
      db.generalRequest.findMany({
        where,
        include: {
          employee: { select: { id: true, firstName: true, lastName: true, employeeNumber: true } },
          inventoryItem: { select: { id: true, name: true, itemNumber: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * take,
        take,
      }),
      db.generalRequest.count({ where }),
    ]);

    return ok({ items, total, page, take });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "requests.view_own");
    if (!user.employeeId) return fail("Llogaria nuk është e lidhur me një punonjës.");
    const body = requestCreateSchema.parse(await request.json());
    if (
      body.inventoryItemId &&
      !(await db.inventoryItem.findFirst({ where: { id: body.inventoryItemId, companyId: user.companyId } }))
    )
      throw new Error("FORBIDDEN");

    const created = await db.generalRequest.create({
      data: {
        companyId: user.companyId,
        employeeId: user.employeeId,
        type: body.type,
        title: body.title,
        description: body.description,
        priority: body.priority ?? "MEDIUM",
        attachmentKey: body.attachmentKey,
        inventoryItemId: body.inventoryItemId,
        quantity: body.quantity,
        events: {
          create: { actorId: user.id, action: "created", note: "Kërkesa u krijua." },
        },
      },
      include: {
        employee: { select: { id: true, firstName: true, lastName: true, employeeNumber: true } },
        inventoryItem: { select: { id: true, name: true, itemNumber: true } },
      },
    });

    await writeAudit({
      companyId: user.companyId,
      userId: user.id,
      action: "request.created",
      entity: "GeneralRequest",
      entityId: created.id,
      ip: request.headers.get("x-forwarded-for"),
    });

    return ok(created, 201);
  } catch (error) {
    return handleError(error);
  }
}
