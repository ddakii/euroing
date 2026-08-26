import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { handleError, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { employeeVisibility, paymentVisibility } from "@/server/scope";
import { startOfDayUtc } from "@/lib/timezone";
import { vehicleCompliance } from "@/lib/compliance";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    const canFull = hasPermission(user.role, "reports.view");
    const canLimited = hasPermission(user.role, "reports.limited");
    if (!canFull && !canLimited) throw new Error("FORBIDDEN");

    const { searchParams } = request.nextUrl;
    const fromStr = searchParams.get("from");
    const toStr = searchParams.get("to");
    const type = searchParams.get("type") ?? "payments";

    const now = new Date();
    const from = fromStr ? startOfDayUtc(new Date(fromStr)) : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const to = toStr ? startOfDayUtc(new Date(toStr)) : now;
    const companyId = user.companyId;
    const empWhere = employeeVisibility(user);
    const payWhere = paymentVisibility(user);

    const company = await db.company.findUniqueOrThrow({
      where: { id: companyId },
      select: { vehicleWarningDays: true, currency: true },
    });

    const [
      employeesTotal,
      employeesActive,
      employeesOnLeave,
      attendanceGroups,
      timeOff,
      payments,
      inventory,
      inventoryTxns,
      vehicles,
      maintenances,
    ] = await Promise.all([
      db.employee.count({ where: empWhere }),
      db.employee.count({ where: { ...empWhere, status: "ACTIVE" } }),
      db.employee.count({ where: { ...empWhere, status: "ON_LEAVE" } }),
      db.attendance.groupBy({
        by: ["status"],
        where: { companyId, date: { gte: from, lte: to }, ...(user.role === "EMPLOYEE" || user.role === "MANAGER" ? { employee: empWhere } : {}) },
        _count: true,
      }),
      db.timeOffRequest.findMany({
        where: {
          companyId,
          startDate: { lte: to },
          endDate: { gte: from },
          ...(user.role === "EMPLOYEE" || user.role === "MANAGER" ? { employee: empWhere } : {}),
        },
        include: { employee: { select: { firstName: true, lastName: true, employeeNumber: true } } },
      }),
      db.payment.findMany({
        where: { ...payWhere, paymentDate: { gte: from, lte: to } },
        include: { employee: { select: { firstName: true, lastName: true, employeeNumber: true } } },
        orderBy: { paymentDate: "desc" },
      }),
      db.inventoryItem.findMany({ where: { companyId } }),
      db.inventoryTransaction.findMany({
        where: { companyId, createdAt: { gte: from, lte: to } },
        include: { item: { select: { name: true, itemNumber: true, unit: true } } },
        orderBy: { createdAt: "desc" },
      }),
      db.vehicle.findMany({ where: { companyId } }),
      db.vehicleMaintenance.findMany({
        where: { companyId, serviceDate: { gte: from, lte: to } },
        include: { vehicle: { select: { vehicleNumber: true, licensePlate: true } } },
        orderBy: { serviceDate: "desc" },
      }),
    ]);

    const attendanceMap = Object.fromEntries(attendanceGroups.map((g) => [g.status, g._count]));
    const lowStock = inventory.filter((i) => i.quantity <= i.minimumQuantity);
    const complianceRows = vehicles.map((v) => ({
      id: v.id,
      vehicleNumber: v.vehicleNumber,
      licensePlate: v.licensePlate,
      make: v.make,
      model: v.model,
      compliance: vehicleCompliance(v, company.vehicleWarningDays),
    }));

    const summary = {
      employees: { total: employeesTotal, active: employeesActive, onLeave: employeesOnLeave },
      attendance: {
        present: attendanceMap.PRESENT ?? 0,
        absent: attendanceMap.ABSENT ?? 0,
        late: attendanceMap.LATE ?? 0,
        halfDay: attendanceMap.HALF_DAY ?? 0,
        sick: attendanceMap.SICK ?? 0,
        vacation: attendanceMap.VACATION ?? 0,
      },
      vacation: {
        pending: timeOff.filter((t) => t.status === "PENDING").length,
        approved: timeOff.filter((t) => t.status === "APPROVED").length,
        days: timeOff.filter((t) => t.status === "APPROVED").reduce((s, t) => s + t.days, 0),
      },
      payments: {
        count: payments.length,
        grossCents: payments.reduce((s, p) => s + p.grossCents, 0),
        netCents: payments.reduce((s, p) => s + p.netCents, 0),
        paidCount: payments.filter((p) => p.status === "PAID").length,
      },
      inventory: {
        items: inventory.length,
        lowStock: lowStock.length,
        valueCents: inventory.reduce((s, i) => s + i.costCents * i.quantity, 0),
      },
      inventoryUsage: {
        transactions: inventoryTxns.length,
        qtyOut: inventoryTxns.filter((t) => t.quantityChange < 0).reduce((s, t) => s + Math.abs(t.quantityChange), 0),
      },
      compliance: {
        expired: complianceRows.filter((v) => Object.values(v.compliance).includes("EXPIRED")).length,
        expiring: complianceRows.filter((v) => Object.values(v.compliance).includes("EXPIRING_SOON")).length,
        valid: complianceRows.filter((v) => !Object.values(v.compliance).some((s) => s === "EXPIRED" || s === "EXPIRING_SOON")).length,
      },
      maintenance: {
        count: maintenances.length,
        costCents: maintenances.reduce((s, m) => s + m.costCents, 0),
      },
    };

    let rows: Record<string, string | number | null>[] = [];
    if (type === "employees") {
      const list = await db.employee.findMany({
        where: empWhere,
        include: { department: true },
        orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      });
      rows = list.map((e) => ({
        number: e.employeeNumber,
        name: `${e.firstName} ${e.lastName}`,
        position: e.position,
        department: e.department?.name ?? "",
        status: e.status,
      }));
    } else if (type === "attendance" || type === "absence") {
      const list = await db.attendance.findMany({
        where: {
          companyId,
          date: { gte: from, lte: to },
          ...(type === "absence" ? { status: { in: ["ABSENT", "SICK", "VACATION"] } } : {}),
          ...(user.role === "EMPLOYEE" || user.role === "MANAGER" ? { employee: empWhere } : {}),
        },
        include: { employee: { select: { firstName: true, lastName: true, employeeNumber: true } } },
        orderBy: { date: "desc" },
        take: 500,
      });
      rows = list.map((a) => ({
        date: a.date.toISOString().slice(0, 10),
        employee: `${a.employee.firstName} ${a.employee.lastName}`,
        number: a.employee.employeeNumber,
        status: a.status,
        minutes: a.totalMinutes ?? 0,
      }));
    } else if (type === "vacation") {
      rows = timeOff.map((t) => ({
        employee: `${t.employee.firstName} ${t.employee.lastName}`,
        type: t.type,
        start: t.startDate.toISOString().slice(0, 10),
        end: t.endDate.toISOString().slice(0, 10),
        days: t.days,
        status: t.status,
      }));
    } else if (type === "payments") {
      rows = payments.map((p) => ({
        employee: `${p.employee.firstName} ${p.employee.lastName}`,
        period: p.payPeriod,
        date: p.paymentDate.toISOString().slice(0, 10),
        grossCents: p.grossCents,
        netCents: p.netCents,
        status: p.status,
      }));
    } else if (type === "inventory") {
      rows = inventory.map((i) => ({
        number: i.itemNumber,
        name: i.name,
        category: i.category,
        quantity: i.quantity,
        minimum: i.minimumQuantity,
        costCents: i.costCents,
      }));
    } else if (type === "inventoryUsage") {
      rows = inventoryTxns.map((t) => ({
        date: t.createdAt.toISOString().slice(0, 10),
        item: t.item.name,
        type: t.type,
        change: t.quantityChange,
        reason: t.reason,
      }));
    } else if (type === "compliance") {
      rows = complianceRows.map((v) => ({
        number: v.vehicleNumber,
        plate: v.licensePlate,
        registration: v.compliance.registration ?? "",
        insurance: v.compliance.insurance ?? "",
        inspection: v.compliance.inspection ?? "",
      }));
    } else if (type === "vehicleMaintenance" || type === "maintenanceCosts") {
      rows = maintenances.map((m) => ({
        date: m.serviceDate.toISOString().slice(0, 10),
        vehicle: m.vehicle.vehicleNumber,
        type: m.serviceType,
        costCents: m.costCents,
        vendor: m.vendor ?? "",
      }));
    }

    return ok({ from, to, type, currency: company.currency, summary, rows });
  } catch (error) {
    return handleError(error);
  }
}
