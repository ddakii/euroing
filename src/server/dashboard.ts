import { db } from "@/lib/db";
import type { AuthUser } from "@/lib/auth/session";
import { isAdminRole } from "@/lib/auth/permissions";

function soon(days: number) {
  return new Date(Date.now() + days * 86_400_000);
}

export async function getDashboardData(user: AuthUser) {
  const companyId = user.companyId;
  const now = new Date();
  const horizon = soon(30);

  const employeeWhere =
    user.role === "EMPLOYEE"
      ? { companyId, id: user.employeeId ?? "__none__" }
      : user.role === "MANAGER"
        ? { companyId, OR: [{ id: user.employeeId ?? "__none__" }, { managerId: user.employeeId }] }
        : { companyId };

  const [
    totalEmployees,
    activeEmployees,
    onLeave,
    pendingTimeOff,
    pendingRequests,
    pendingInventory,
    vehicles,
    lowStock,
    unread,
    recentPayments,
    recentRequests,
    announcements,
    timeOffBalance,
    expiringReg,
    expiringIns,
    expiringInsp,
    attendanceSeries,
    payrollSeries,
    timeOffSeries,
    inventorySeries,
    maintenanceSeries,
  ] = await Promise.all([
    db.employee.count({ where: employeeWhere }),
    db.employee.count({ where: { ...employeeWhere, status: "ACTIVE" } }),
    db.employee.count({ where: { ...employeeWhere, status: "ON_LEAVE" } }),
    db.timeOffRequest.count({
      where: { companyId, status: "PENDING", ...(user.role === "EMPLOYEE" ? { employeeId: user.employeeId ?? "" } : {}) },
    }),
    db.generalRequest.count({
      where: {
        companyId,
        status: { in: ["OPEN", "IN_REVIEW"] },
        ...(user.role === "EMPLOYEE" ? { employeeId: user.employeeId ?? "" } : {}),
      },
    }),
    user.role === "EMPLOYEE"
      ? Promise.resolve(0)
      : db.generalRequest.count({
          where: { companyId, type: "INVENTORY", status: { in: ["OPEN", "IN_REVIEW"] } },
        }),
    user.role === "EMPLOYEE" ? Promise.resolve(0) : db.vehicle.count({ where: { companyId } }),
    user.role === "EMPLOYEE"
      ? Promise.resolve(0)
      : db.inventoryItem
          .findMany({
            where: { companyId, status: "ACTIVE" },
            select: { quantity: true, minimumQuantity: true },
          })
          .then((items) => items.filter((i) => i.quantity <= i.minimumQuantity).length),
    db.notification.count({ where: { userId: user.id, readAt: null } }),
    db.payment.findMany({
      where: {
        companyId,
        ...(user.role === "EMPLOYEE" ? { employeeId: user.employeeId ?? "" } : {}),
      },
      include: { employee: { select: { firstName: true, lastName: true } } },
      orderBy: { paymentDate: "desc" },
      take: 6,
    }),
    db.generalRequest.findMany({
      where: {
        companyId,
        ...(user.role === "EMPLOYEE" ? { employeeId: user.employeeId ?? "" } : {}),
      },
      include: { employee: { select: { firstName: true, lastName: true } } },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    db.announcement.findMany({
      where: {
        companyId,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    user.employeeId
      ? db.timeOffBalance.findFirst({
          where: { employeeId: user.employeeId, year: now.getUTCFullYear(), type: "VACATION" },
        })
      : Promise.resolve(null),
    user.role === "EMPLOYEE"
      ? Promise.resolve(0)
      : db.vehicle.count({
          where: { companyId, registrationExpiresAt: { lte: horizon, gte: now } },
        }),
    user.role === "EMPLOYEE"
      ? Promise.resolve(0)
      : db.vehicle.count({
          where: { companyId, insuranceExpiresAt: { lte: horizon, gte: now } },
        }),
    user.role === "EMPLOYEE"
      ? Promise.resolve(0)
      : db.vehicle.count({
          where: { companyId, inspectionExpiresAt: { lte: horizon, gte: now } },
        }),
    user.role === "EMPLOYEE" ? Promise.resolve([]) : getAttendanceSeries(companyId),
    user.role === "EMPLOYEE" ? Promise.resolve([]) : getPayrollSeries(companyId),
    user.role === "EMPLOYEE" ? Promise.resolve([]) : getTimeOffSeries(companyId),
    user.role === "EMPLOYEE" ? Promise.resolve([]) : getInventorySeries(companyId),
    user.role === "EMPLOYEE" ? Promise.resolve([]) : getMaintenanceSeries(companyId),
  ]);

  const attention = user.role === "EMPLOYEE" ? [] : await getAttention(companyId);
  const vehiclesAttention = attention.filter((a) => a.kind === "vehicle").length;

  return {
    isAdmin: isAdminRole(user.role),
    isEmployee: user.role === "EMPLOYEE",
    stats: {
      totalEmployees,
      activeEmployees,
      onLeave,
      pendingRequests: pendingTimeOff + pendingRequests,
      pendingInventory,
      vehicles,
      vehiclesAttention,
      upcomingRegistrations: expiringReg,
      upcomingInsurance: expiringIns,
      upcomingInspections: expiringInsp,
      lowStock,
      unread,
    },
    recentPayments,
    recentRequests,
    announcements,
    timeOffBalance,
    attention,
    charts: {
      attendance: attendanceSeries,
      payroll: payrollSeries,
      timeOff: timeOffSeries,
      inventory: inventorySeries,
      maintenance: maintenanceSeries,
    },
  };
}

async function getAttention(companyId: string) {
  const now = new Date();
  const soonDate = new Date(Date.now() + 7 * 86_400_000);
  const [vehicles, lowItems, pendingLeave] = await Promise.all([
    db.vehicle.findMany({
      where: {
        companyId,
        OR: [
          { registrationExpiresAt: { lte: soonDate } },
          { insuranceExpiresAt: { lte: soonDate } },
          { inspectionExpiresAt: { lte: soonDate } },
        ],
      },
      take: 10,
    }),
    db.inventoryItem.findMany({
      where: { companyId, status: "ACTIVE" },
      take: 40,
    }),
    db.timeOffRequest.findMany({
      where: { companyId, status: "PENDING" },
      include: { employee: true },
      take: 8,
    }),
  ]);

  const items = [
    ...vehicles.flatMap((v) => {
      const rows: { kind: "vehicle"; title: string; detail: string; href: string; severity: "URGENT" | "HIGH" | "MEDIUM" | "LOW" }[] = [];
      if (v.registrationExpiresAt && v.registrationExpiresAt <= soonDate) {
        const expired = v.registrationExpiresAt < now;
        rows.push({
          kind: "vehicle",
          title: `Regjistrimi i ${v.vehicleNumber}`,
          detail: expired ? "Ka skaduar" : "Skadon brenda 7 ditëve",
          href: `/vehicles/${v.id}`,
          severity: expired ? "URGENT" : "HIGH",
        });
      }
      if (v.insuranceExpiresAt && v.insuranceExpiresAt <= soonDate) {
        const expired = v.insuranceExpiresAt < now;
        rows.push({
          kind: "vehicle",
          title: `Sigurimi i ${v.vehicleNumber}`,
          detail: expired ? "Ka skaduar" : "Skadon brenda 7 ditëve",
          href: `/vehicles/${v.id}`,
          severity: expired ? "URGENT" : "HIGH",
        });
      }
      if (v.inspectionExpiresAt && v.inspectionExpiresAt <= soonDate) {
        const expired = v.inspectionExpiresAt < now;
        rows.push({
          kind: "vehicle",
          title: `Inspektimi i ${v.vehicleNumber}`,
          detail: expired ? "Ka skaduar" : "Skadon brenda 7 ditëve",
          href: `/vehicles/${v.id}`,
          severity: expired ? "URGENT" : "HIGH",
        });
      }
      return rows;
    }),
    ...lowItems
      .filter((i) => i.quantity <= i.minimumQuantity)
      .slice(0, 8)
      .map((i) => ({
        kind: "inventory" as const,
        title: i.name,
        detail: `Stok i ulët: ${i.quantity}/${i.minimumQuantity}`,
        href: "/inventory",
        severity: i.quantity === 0 ? ("HIGH" as const) : ("MEDIUM" as const),
      })),
    ...pendingLeave.map((r) => ({
      kind: "request" as const,
      title: `Leje: ${r.employee.firstName} ${r.employee.lastName}`,
      detail: `${r.type} · ${r.days} ditë`,
      href: "/time-off",
      severity: "MEDIUM" as const,
    })),
  ];

  return items.slice(0, 12);
}

async function getAttendanceSeries(companyId: string) {
  const from = new Date();
  from.setUTCDate(from.getUTCDate() - 13);
  const rows = await db.attendance.groupBy({
    by: ["date", "status"],
    where: { companyId, date: { gte: from } },
    _count: true,
  });
  const map = new Map<string, { date: string; present: number; absent: number }>();
  for (const row of rows) {
    const key = row.date.toISOString().slice(0, 10);
    const cur = map.get(key) ?? { date: key, present: 0, absent: 0 };
    if (row.status === "PRESENT" || row.status === "LATE" || row.status === "HALF_DAY") cur.present += row._count;
    if (row.status === "ABSENT") cur.absent += row._count;
    map.set(key, cur);
  }
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
}

async function getPayrollSeries(companyId: string) {
  const from = new Date();
  from.setUTCMonth(from.getUTCMonth() - 5);
  const rows = await db.payment.findMany({
    where: { companyId, status: "PAID", paymentDate: { gte: from } },
    select: { paymentDate: true, netCents: true },
  });
  const map = new Map<string, number>();
  for (const row of rows) {
    const key = `${row.paymentDate.getUTCFullYear()}-${String(row.paymentDate.getUTCMonth() + 1).padStart(2, "0")}`;
    map.set(key, (map.get(key) ?? 0) + row.netCents);
  }
  return [...map.entries()].map(([month, netCents]) => ({ month, netCents }));
}

async function getTimeOffSeries(companyId: string) {
  const rows = await db.timeOffRequest.groupBy({
    by: ["type"],
    where: { companyId, status: "APPROVED" },
    _sum: { days: true },
  });
  return rows.map((r) => ({ type: r.type, days: r._sum.days ?? 0 }));
}

async function getInventorySeries(companyId: string) {
  const from = new Date();
  from.setUTCDate(from.getUTCDate() - 29);
  const rows = await db.inventoryTransaction.findMany({
    where: { companyId, createdAt: { gte: from } },
    select: { createdAt: true, quantityChange: true },
  });
  const map = new Map<string, number>();
  for (const row of rows) {
    const key = row.createdAt.toISOString().slice(0, 10);
    map.set(key, (map.get(key) ?? 0) + Math.abs(row.quantityChange));
  }
  return [...map.entries()].map(([date, qty]) => ({ date, qty }));
}

async function getMaintenanceSeries(companyId: string) {
  const from = new Date();
  from.setUTCMonth(from.getUTCMonth() - 5);
  const rows = await db.vehicleMaintenance.findMany({
    where: { companyId, serviceDate: { gte: from } },
    select: { serviceDate: true, costCents: true },
  });
  const map = new Map<string, number>();
  for (const row of rows) {
    const key = `${row.serviceDate.getUTCFullYear()}-${String(row.serviceDate.getUTCMonth() + 1).padStart(2, "0")}`;
    map.set(key, (map.get(key) ?? 0) + row.costCents);
  }
  return [...map.entries()].map(([month, costCents]) => ({ month, costCents }));
}
