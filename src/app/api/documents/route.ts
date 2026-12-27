import { z } from "zod";
import { pagination } from "@/lib/api";
import { storeUpload } from "@/server/upload";
import { NextRequest } from "next/server";
import { DocumentOwnerType } from "@prisma/client";
import { db } from "@/lib/db";
import { handleError, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { documentVisibility } from "@/server/scope";
import { documentCreateSchema } from "@/lib/validations/modules";
import { writeAudit } from "@/lib/audit";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "documents.view");
    const { searchParams } = request.nextUrl;
    const q = searchParams.get("q")?.trim() ?? "";
    const ownerType = searchParams.get("ownerType") ?? undefined;
    const employeeId = searchParams.get("employeeId") ?? undefined;
    const vehicleId = searchParams.get("vehicleId") ?? undefined;
    const { page, take } = pagination(searchParams);

    const where = {
      AND: [documentVisibility(user)],
      ...(ownerType ? { ownerType: z.enum(DocumentOwnerType).parse(ownerType) } : {}),
      ...(employeeId ? { employeeId } : {}),
      ...(vehicleId ? { vehicleId } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" as const } },
              { category: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      db.document.findMany({
        where,
        include: {
          employee: { select: { firstName: true, lastName: true } },
          vehicle: { select: { vehicleNumber: true, licensePlate: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * take,
        take,
      }),
      db.document.count({ where }),
    ]);

    return ok({ items, total, page, take });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "documents.manage");
    const form = request.headers.get("content-type")?.startsWith("multipart/form-data")
      ? await request.formData()
      : null;
    const body = documentCreateSchema.parse(form ? Object.fromEntries(form) : await request.json());
    const file = form?.get("upload");
    if (
      body.ownerType === "EMPLOYEE" &&
      (!body.employeeId ||
        !(await db.employee.findFirst({ where: { id: body.employeeId, companyId: user.companyId } })))
    )
      throw new Error("FORBIDDEN");
    if (
      body.ownerType === "VEHICLE" &&
      (!body.vehicleId || !(await db.vehicle.findFirst({ where: { id: body.vehicleId, companyId: user.companyId } })))
    )
      throw new Error("FORBIDDEN");
    if ((body.ownerType !== "VEHICLE" && body.vehicleId) || (body.ownerType !== "EMPLOYEE" && body.employeeId))
      throw new Error("FORBIDDEN");

    const created = await db.$transaction(async (tx) => {
      const stored = file instanceof File ? await storeUpload(tx, user.companyId, file) : null;
      return tx.document.create({
        data: {
          companyId: user.companyId,
          ownerType: body.ownerType,
          employeeId: body.employeeId,
          vehicleId: body.vehicleId,
          title: body.title,
          category: body.category,
          fileKey: stored ? "private/" + stored.id : "",
          mimeType: file instanceof File ? file.type : "application/octet-stream",
          sizeBytes: file instanceof File ? file.size : 0,
          uploadedById: user.id,
        },
      });
    });

    await writeAudit({
      companyId: user.companyId,
      userId: user.id,
      action: "document.created",
      entity: "Document",
      entityId: created.id,
      ip: request.headers.get("x-forwarded-for"),
    });

    return ok(created, 201);
  } catch (error) {
    return handleError(error);
  }
}
