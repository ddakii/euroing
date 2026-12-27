import { z } from "zod";
import { pagination } from "@/lib/api";
import { NextRequest } from "next/server";
import { VehicleStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { handleError, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { vehicleCreateSchema } from "@/lib/validations/modules";
import { writeAudit } from "@/lib/audit";
import { vehicleCompliance } from "@/lib/compliance";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "vehicles.view");
    const { searchParams } = request.nextUrl;
    const q = searchParams.get("q")?.trim() ?? "";
    const status = searchParams.get("status") ?? undefined;
    const { page, take } = pagination(searchParams);

    const company = await db.company.findUniqueOrThrow({
      where: { id: user.companyId },
      select: { vehicleWarningDays: true },
    });

    const where = {
      companyId: user.companyId,
      ...(status ? { status: z.enum(VehicleStatus).parse(status) } : {}),
      ...(q
        ? {
            OR: [
              { vehicleNumber: { contains: q, mode: "insensitive" as const } },
              { licensePlate: { contains: q, mode: "insensitive" as const } },
              { make: { contains: q, mode: "insensitive" as const } },
              { model: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      db.vehicle.findMany({
        where,
        include: {
          department: { select: { name: true } },
          assignments: {
            where: { endDate: null },
            include: { employee: { select: { firstName: true, lastName: true } } },
            take: 1,
          },
        },
        orderBy: { vehicleNumber: "asc" },
        skip: (page - 1) * take,
        take,
      }),
      db.vehicle.count({ where }),
    ]);

    const items = rows.map((v) => ({
      ...v,
      compliance: vehicleCompliance(v, company.vehicleWarningDays),
      assignedTo: v.assignments[0]?.employee ?? null,
    }));

    return ok({ items, total, page, take, warningDays: company.vehicleWarningDays });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "vehicles.manage");
    const body = vehicleCreateSchema.parse(await request.json());
    if (
      body.departmentId &&
      !(await db.department.findFirst({ where: { id: body.departmentId, companyId: user.companyId } }))
    )
      throw new Error("FORBIDDEN");

    const count = await db.vehicle.count({ where: { companyId: user.companyId } });
    const vehicleNumber = body.vehicleNumber?.trim() || `AUT-${String(count + 1).padStart(3, "0")}`;

    const created = await db.vehicle.create({
      data: {
        companyId: user.companyId,
        vehicleNumber,
        make: body.make,
        model: body.model,
        year: body.year,
        licensePlate: body.licensePlate,
        vin: body.vin,
        color: body.color,
        mileage: body.mileage ?? 0,
        departmentId: body.departmentId,
        status: body.status ?? "ACTIVE",
        purchaseDate: body.purchaseDate ? new Date(body.purchaseDate) : null,
        registrationExpiresAt: body.registrationExpiresAt ? new Date(body.registrationExpiresAt) : null,
        insuranceExpiresAt: body.insuranceExpiresAt ? new Date(body.insuranceExpiresAt) : null,
        inspectionExpiresAt: body.inspectionExpiresAt ? new Date(body.inspectionExpiresAt) : null,
        roadTaxExpiresAt: body.roadTaxExpiresAt ? new Date(body.roadTaxExpiresAt) : null,
      },
    });

    await writeAudit({
      companyId: user.companyId,
      userId: user.id,
      action: "vehicle.created",
      entity: "Vehicle",
      entityId: created.id,
      ip: request.headers.get("x-forwarded-for"),
    });

    return ok(created, 201);
  } catch (error) {
    return handleError(error);
  }
}
