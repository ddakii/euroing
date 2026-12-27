import { withHours } from "@/server/hours";
import { z } from "zod";
import { fail } from "@/lib/api";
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
    const fromStr = z.iso.date().nullable().parse(searchParams.get("from"));
    const toStr = z.iso.date().nullable().parse(searchParams.get("to"));
    const type = z
      .enum([
        "payments",
        "departments",
        "availability",
        "trend",
        "overtime",
        "employees",
        "attendance",
        "absence",
        "vacation",
        "inventory",
        "inventoryUsage",
        "compliance",
        "vehicleMaintenance",
        "maintenanceCosts",
      ])
      .parse(searchParams.get("type") ?? "payments");

    const now = new Date();
    const from = fromStr
      ? startOfDayUtc(new Date(fromStr))
      : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const to = toStr ? new Date(Date.parse(toStr) + 86399999) : now;
    if (to < from) return fail("Kontrolloni intervalin e datave.", 422);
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
        where: {
          companyId,
          date: { gte: from, lte: to },
          ...(user.role === "EMPLOYEE" || user.role === "MANAGER" ? { employee: empWhere } : {}),
        },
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
        valid: complianceRows.filter(
          (v) => !Object.values(v.compliance).some((s) => s === "EXPIRED" || s === "EXPIRING_SOON"),
        ).length,
      },
      maintenance: {
        count: maintenances.length,
        costCents: maintenances.reduce((s, m) => s + m.costCents, 0),
      },
    };

    let rows: Record<string, string | number | null>[] = [];
    if (type === "departments" || type === "availability") {
      const people = await db.employee.findMany({
        where: empWhere,
        select: {
          firstName: true,
          lastName: true,
          department: { select: { name: true } },
          payments: {
            where: { companyId, status: "PAID", paymentDate: { gte: from, lte: to } },
            select: { grossCents: true },
          },
          shifts: { where: { date: { gte: from, lte: to } }, select: { kind: true } },
          timeOffRequests: {
            where: { companyId, status: "APPROVED", startDate: { lte: to }, endDate: { gte: from } },
            select: { startDate: true, endDate: true },
          },
          tasks: { where: { due: { gte: from, lte: to } }, select: { stage: true } },
          attendance: { where: { companyId, date: { gte: from, lte: to } }, select: { totalMinutes: true } },
        },
      });
      if (type === "availability") {
        rows = people.map((e) => ({
          employee: e.firstName + " " + e.lastName,
          department: e.department?.name ?? "—",
          shifts: e.shifts.filter((s) => s.kind === "SHIFT").length,
          available: e.shifts.filter((s) => s.kind === "AVAILABLE").length,
          unavailable: e.shifts.filter((s) => s.kind === "UNAVAILABLE").length,
          leaveDays: e.timeOffRequests.reduce(
            (sum, l) => sum + 1 + Math.floor((Math.min(+to, +l.endDate) - Math.max(+from, +l.startDate)) / 86400000),
            0,
          ),
        }));
      } else {
        const groups = new Map<
          string,
          { department: string; staff: number; minutes: number; tasks: number; completed: number; grossCents: number }
        >();
        for (const e of people) {
          const department = e.department?.name ?? "—";
          const g = groups.get(department) ?? {
            department,
            staff: 0,
            minutes: 0,
            tasks: 0,
            completed: 0,
            grossCents: 0,
          };
          g.staff++;
          g.tasks += e.tasks.length;
          g.completed += e.tasks.filter((t) => t.stage === "DONE").length;
          g.grossCents += e.payments.reduce((s, p) => s + p.grossCents, 0);
          g.minutes += e.attendance.reduce((s, a) => s + (a.totalMinutes ?? 0), 0);
          groups.set(department, g);
        }
        rows = [...groups.values()];
      }
    } else if (type === "employees") {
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
    } else if (type === "attendance" || type === "absence" || type === "overtime" || type === "trend") {
      const list = await db.attendance.findMany({
        where: {
          companyId,
          date: { gte: from, lte: to },
          ...(type === "absence" ? { status: { in: ["ABSENT", "SICK", "VACATION"] } } : {}),
          ...(user.role === "EMPLOYEE" || user.role === "MANAGER" ? { employee: empWhere } : {}),
        },
        include: { employee: { select: { firstName: true, lastName: true, employeeNumber: true } } },
        orderBy: { date: "desc" },
      });
      const records = await withHours(list, companyId, user.timezone);
      if (type === "trend") {
        const days = new Map<
          string,
          { date: string; present: number; absent: number; late: number; overtime: number }
        >();
        for (const a of records) {
          const date = a.date.toISOString().slice(0, 10);
          const row = days.get(date) ?? { date, present: 0, absent: 0, late: 0, overtime: 0 };
          if (["PRESENT", "LATE", "HALF_DAY"].includes(a.status)) row.present++;
          if (a.status === "ABSENT") row.absent++;
          if (a.status === "LATE" || a.late > 0) row.late++;
          row.overtime += a.overtime;
          days.set(date, row);
        }
        rows = [...days.values()].reverse();
      } else
        rows = records
          .filter((a) => type !== "overtime" || a.overtime > 0)
          .map((a) => ({
            date: a.date.toISOString().slice(0, 10),
            employee: `${a.employee.firstName} ${a.employee.lastName}`,
            number: a.employee.employeeNumber,
            status: a.status,
            minutes: a.totalMinutes ?? 0,
            overtime: a.overtime,
            lateMinutes: a.late,
            earlyMinutes: a.early,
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
        bonusCents: p.bonusCents,
        deductionCents: p.deductionCents,
        overtime: p.overtimeMinutes,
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
