import { NextRequest } from "next/server";
import type { DocumentOwnerType } from "@prisma/client";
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
    const page = Math.max(1, Number(searchParams.get("page") ?? 1));
    const take = Math.min(100, Math.max(1, Number(searchParams.get("take") ?? 20)));

    const where = {
      ...documentVisibility(user),
      ...(ownerType ? { ownerType: ownerType as DocumentOwnerType } : {}),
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
    const body = documentCreateSchema.parse(await request.json());

    const created = await db.document.create({
      data: {
        companyId: user.companyId,
        ownerType: body.ownerType,
        employeeId: body.employeeId,
        vehicleId: body.vehicleId,
        title: body.title,
        category: body.category,
        fileKey: body.fileKey ?? "",
        mimeType: body.mimeType ?? "application/octet-stream",
        sizeBytes: body.sizeBytes ?? 0,
        uploadedById: user.id,
      },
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
