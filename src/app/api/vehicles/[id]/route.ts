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
    if (
      body.departmentId &&
      !(await db.department.findFirst({ where: { id: body.departmentId, companyId: user.companyId } }))
    )
      throw new Error("FORBIDDEN");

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

import { z } from "zod";
export async function POST(request: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const { role, companyId, id: userId } = await requireUser();
    requirePermission(role, "vehicles.manage");
    const { employeeId } = z.object({ employeeId: z.string().max(100) }).parse(await request.json());
    return await db.$transaction(
      async (tx) => {
        const vehicle = await tx.vehicle.findFirst({ where: { id, companyId } });
        if (!vehicle) throw new Error("NOT_FOUND");
        if (employeeId) {
          if (vehicle.status !== "ACTIVE") return fail("Automjeti nuk është aktiv.", 409);
          const employee = await tx.employee.findFirst({ where: { companyId, id: employeeId, status: "ACTIVE" } });
          if (!employee) throw new Error("NOT_FOUND");
          if (
            await tx.vehicleAssignment.findFirst({
              where: { companyId, endDate: null, employeeId, vehicleId: { not: id } },
            })
          )
            return fail("Ky punonjës ka një automjet tjetër aktiv.", 409);
        }
        const now = new Date();
        await tx.vehicleAssignment.updateMany({
          where: { companyId, vehicleId: id, endDate: null },
          data: { endDate: now },
        });
        if (employeeId)
          await tx.vehicleAssignment.create({ data: { companyId, vehicleId: id, employeeId, startDate: now } });
        await tx.auditLog.create({
          data: {
            companyId,
            userId,
            entity: "Vehicle",
            entityId: id,
            action: "vehicle.assignment",
            metadata: { employeeId },
          },
        });
        return ok({ employeeId });
      },
      { isolationLevel: "Serializable" },
    );
  } catch (e) {
    return handleError(e);
  }
}
