import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { handleError, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { hasPermission, requirePermission } from "@/lib/auth/permissions";
import { maintenanceCreateSchema } from "@/lib/validations/modules";
import { writeAudit } from "@/lib/audit";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!hasPermission(user.role, "maintenance.view") && !hasPermission(user.role, "vehicles.view")) {
      throw new Error("FORBIDDEN");
    }
    const { searchParams } = request.nextUrl;
    const vehicleId = searchParams.get("vehicleId") ?? undefined;
    const from = searchParams.get("from") ?? undefined;
    const to = searchParams.get("to") ?? undefined;
    const page = Math.max(1, Number(searchParams.get("page") ?? 1));
    const take = Math.min(100, Math.max(1, Number(searchParams.get("take") ?? 20)));

    const where = {
      companyId: user.companyId,
      ...(vehicleId ? { vehicleId } : {}),
      ...(from || to
        ? {
            serviceDate: {
              ...(from ? { gte: new Date(from) } : {}),
              ...(to ? { lte: new Date(to) } : {}),
            },
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      db.vehicleMaintenance.findMany({
        where,
        include: {
          vehicle: { select: { id: true, vehicleNumber: true, licensePlate: true, make: true, model: true } },
        },
        orderBy: { serviceDate: "desc" },
        skip: (page - 1) * take,
        take,
      }),
      db.vehicleMaintenance.count({ where }),
    ]);

    const now = new Date();
    const tagged = items.map((row) => ({
      ...row,
      dueStatus:
        row.nextServiceDate == null
          ? null
          : row.nextServiceDate < now
            ? "overdue"
            : row.nextServiceDate.getTime() - now.getTime() <= 14 * 86_400_000
              ? "upcoming"
              : "ok",
    }));

    return ok({ items: tagged, total, page, take });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "maintenance.manage");
    const body = maintenanceCreateSchema.parse(await request.json());

    const vehicle = await db.vehicle.findFirst({ where: { id: body.vehicleId, companyId: user.companyId } });
    if (!vehicle) throw new Error("NOT_FOUND");

    const created = await db.vehicleMaintenance.create({
      data: {
        companyId: user.companyId,
        vehicleId: vehicle.id,
        serviceDate: new Date(body.serviceDate),
        mileage: body.mileage,
        serviceType: body.serviceType,
        description: body.description,
        costCents: body.costCents ?? 0,
        vendor: body.vendor,
        nextServiceDate: body.nextServiceDate ? new Date(body.nextServiceDate) : null,
        nextServiceMileage: body.nextServiceMileage,
        invoiceKey: body.invoiceKey,
      },
      include: {
        vehicle: { select: { id: true, vehicleNumber: true, licensePlate: true, make: true, model: true } },
      },
    });

    if (body.mileage && body.mileage > vehicle.mileage) {
      await db.vehicle.update({ where: { id: vehicle.id }, data: { mileage: body.mileage } });
    }

    await writeAudit({
      companyId: user.companyId,
      userId: user.id,
      action: "maintenance.created",
      entity: "VehicleMaintenance",
      entityId: created.id,
      ip: request.headers.get("x-forwarded-for"),
    });

    return ok(created, 201);
  } catch (error) {
    return handleError(error);
  }
}
