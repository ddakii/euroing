import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { fail, handleError, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { vehicleUpdateSchema } from "@/lib/validations/modules";
import { writeAudit } from "@/lib/audit";
import { vehicleCompliance } from "@/lib/compliance";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, ctx: Ctx) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "vehicles.view");
    const { id } = await ctx.params;

    const [vehicle, company] = await Promise.all([
      db.vehicle.findFirst({
        where: { id, companyId: user.companyId },
        include: {
          department: true,
          assignments: {
            include: { employee: { select: { id: true, firstName: true, lastName: true } } },
            orderBy: { startDate: "desc" },
            take: 10,
          },
          maintenances: { orderBy: { serviceDate: "desc" }, take: 10 },
          documents: { orderBy: { createdAt: "desc" } },
        },
      }),
      db.company.findUniqueOrThrow({
        where: { id: user.companyId },
        select: { vehicleWarningDays: true },
      }),
    ]);
    if (!vehicle) return fail("Nuk u gjet.", 404, "NOT_FOUND");

    return ok({
      ...vehicle,
      compliance: vehicleCompliance(vehicle, company.vehicleWarningDays),
      warningDays: company.vehicleWarningDays,
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: NextRequest, ctx: Ctx) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "vehicles.manage");
    const { id } = await ctx.params;
    const body = vehicleUpdateSchema.parse(await request.json());

    const existing = await db.vehicle.findFirst({ where: { id, companyId: user.companyId } });
    if (!existing) return fail("Nuk u gjet.", 404, "NOT_FOUND");

    const updated = await db.vehicle.update({
      where: { id },
      data: {
        vehicleNumber: body.vehicleNumber,
        make: body.make,
        model: body.model,
        year: body.year,
        licensePlate: body.licensePlate,
        vin: body.vin,
        color: body.color,
        mileage: body.mileage,
        departmentId: body.departmentId,
        status: body.status,
        purchaseDate: body.purchaseDate ? new Date(body.purchaseDate) : undefined,
        registrationExpiresAt: body.registrationExpiresAt ? new Date(body.registrationExpiresAt) : undefined,
        insuranceExpiresAt: body.insuranceExpiresAt ? new Date(body.insuranceExpiresAt) : undefined,
        inspectionExpiresAt: body.inspectionExpiresAt ? new Date(body.inspectionExpiresAt) : undefined,
        roadTaxExpiresAt: body.roadTaxExpiresAt ? new Date(body.roadTaxExpiresAt) : undefined,
      },
    });

    await writeAudit({
      companyId: user.companyId,
      userId: user.id,
      action: "vehicle.updated",
      entity: "Vehicle",
      entityId: id,
      ip: request.headers.get("x-forwarded-for"),
    });

    return ok(updated);
  } catch (error) {
    return handleError(error);
  }
}
