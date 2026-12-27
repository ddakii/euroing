import type { Company, NotificationType } from "@prisma/client";
import { db } from "@/lib/db";
import { notify } from "@/lib/notifications";
import { companyManagerIds } from "@/server/recipients";
import { daysUntil } from "@/lib/compliance";

type JobCompany = Pick<Company, "id" | "name" | "vehicleWarningDays" | "inventoryAlertEnabled">;

async function notifyManagers(
  companyId: string,
  payload: {
    type: NotificationType;
    title: string;
    body: string;
    link?: string;
    dedupeKey: string;
    priority?: "INFO" | "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  },
) {
  const userIds = await companyManagerIds(companyId);
  await Promise.all(
    userIds.map((userId) =>
      notify({
        companyId,
        userId,
        type: payload.type,
        title: payload.title,
        body: payload.body,
        link: payload.link,
        dedupeKey: payload.dedupeKey,
        priority: payload.priority,
      }),
    ),
  );
}

export async function checkVehicleExpirations(company: JobCompany) {
  const warningDays = company.vehicleWarningDays.length > 0 ? company.vehicleWarningDays : [30, 14, 7, 1];
  const vehicles = await db.vehicle.findMany({
    where: { companyId: company.id, status: { in: ["ACTIVE", "MAINTENANCE"] } },
  });

  const checks: {
    field: "registrationExpiresAt" | "insuranceExpiresAt" | "inspectionExpiresAt" | "roadTaxExpiresAt";
    type: string;
    notif: NotificationType;
    label: string;
  }[] = [
    { field: "registrationExpiresAt", type: "registration", notif: "VEHICLE_REGISTRATION", label: "Regjistrimi" },
    { field: "insuranceExpiresAt", type: "insurance", notif: "VEHICLE_INSURANCE", label: "Sigurimi" },
    { field: "inspectionExpiresAt", type: "inspection", notif: "VEHICLE_INSPECTION", label: "Inspektimi" },
    { field: "roadTaxExpiresAt", type: "road_tax", notif: "VEHICLE_REGISTRATION", label: "Taksa rrugore" },
  ];

  let sent = 0;
  for (const vehicle of vehicles) {
    for (const check of checks) {
      const expires = vehicle[check.field];
      const days = daysUntil(expires);
      if (days === null) continue;

      const hitExpired = days < 0;
      const hitWarning = warningDays.includes(days);
      if (!hitExpired && !hitWarning) continue;

      const dayKey = hitExpired ? "expired" : String(days);
      const title = hitExpired
        ? `${check.label} i ${vehicle.vehicleNumber} ka skaduar`
        : `${check.label} i ${vehicle.vehicleNumber} skadon për ${days} ditë`;
      const body = hitExpired
        ? `${vehicle.make} ${vehicle.model} (${vehicle.licensePlate}) — ${check.label.toLowerCase()} ka skaduar.`
        : `${vehicle.make} ${vehicle.model} (${vehicle.licensePlate}) — ${check.label.toLowerCase()} skadon më ${expires?.toISOString().slice(0, 10)}.`;

      await notifyManagers(company.id, {
        type: check.notif,
        title,
        body,
        link: `/vehicles/${vehicle.id}`,
        dedupeKey: `veh:${vehicle.id}:${check.type}:${dayKey}`,
        priority: hitExpired || days <= 7 ? "HIGH" : "MEDIUM",
      });
      sent += 1;
    }
  }
  return { vehicles: vehicles.length, notifications: sent };
}

export async function checkLowStock(company: JobCompany) {
  if (!company.inventoryAlertEnabled) return { items: 0, notifications: 0 };

  const items = await db.inventoryItem.findMany({
    where: { companyId: company.id, status: "ACTIVE" },
  });
  const low = items.filter((item) => item.quantity <= item.minimumQuantity);
  let sent = 0;
  for (const item of low) {
    await notifyManagers(company.id, {
      type: "INVENTORY_LOW_STOCK",
      title: `Stok i ulët: ${item.name}`,
      body: `${item.name} (${item.itemNumber}) ka ${item.quantity} ${item.unit}, minimumi është ${item.minimumQuantity}.`,
      link: "/inventory",
      dedupeKey: `stock:${item.id}:${item.quantity}`,
      priority: "HIGH",
    });
    sent += 1;
  }
  return { items: low.length, notifications: sent };
}

export async function checkMaintenanceDue(company: JobCompany) {
  const warningDays = company.vehicleWarningDays.length > 0 ? company.vehicleWarningDays : [30, 14, 7, 1];
  const horizon = Math.max(...warningDays, 30);
  const until = new Date(Date.now() + horizon * 86_400_000);

  const rows = await db.vehicleMaintenance.findMany({
    where: {
      companyId: company.id,
      nextServiceDate: { lte: until },
    },
    include: { vehicle: { select: { id: true, vehicleNumber: true, make: true, model: true, licensePlate: true } } },
  });

  let sent = 0;
  for (const row of rows) {
    const days = daysUntil(row.nextServiceDate);
    if (days === null) continue;
    const hitExpired = days < 0;
    const hitWarning = warningDays.includes(days);
    if (!hitExpired && !hitWarning) continue;

    const dayKey = hitExpired ? "expired" : String(days);
    const title = hitExpired
      ? `Mirëmbajtja e ${row.vehicle.vehicleNumber} është vonuar`
      : `Mirëmbajtja e ${row.vehicle.vehicleNumber} është për ${days} ditë`;
    const body = `${row.vehicle.make} ${row.vehicle.model} (${row.vehicle.licensePlate}) — ${row.serviceType}.`;

    await notifyManagers(company.id, {
      type: "MAINTENANCE_REMINDER",
      title,
      body,
      link: "/maintenance",
      dedupeKey: `maint:${row.id}:${dayKey}`,
      priority: hitExpired ? "HIGH" : "MEDIUM",
    });
    sent += 1;
  }
  return { items: rows.length, notifications: sent };
}

export async function runCompanyJobs(company: JobCompany) {
  const vehicles = await checkVehicleExpirations(company);
  const stock = await checkLowStock(company);
  const maintenance = await checkMaintenanceDue(company);
  const timezone = (await db.company.findUniqueOrThrow({ where: { id: company.id } })).timezone;
  const today = new Date(new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date()));
  const overdue = await db.workTask.findMany({
    where: { employee: { companyId: company.id }, stage: { not: "DONE" }, due: { lt: today } },
    include: { employee: { select: { userId: true } } },
  });
  const open = await db.attendance.findMany({
    where: { companyId: company.id, clockOut: null, clockIn: { lt: new Date(Date.now() - 86400000) } },
    select: { id: true, date: true, employee: { select: { userId: true } } },
  });
  for (const t of overdue)
    await notify({
      companyId: company.id,
      userId: t.employee.userId,
      type: "REQUEST_UPDATE",
      title: "Detyrë e vonuar",
      body: t.title,
      priority: "HIGH",
      dedupeKey: "task:" + t.id,
      link: "/tasks",
    });
  for (const a of open)
    await notify({
      companyId: company.id,
      userId: a.employee.userId,
      type: "REQUEST_UPDATE",
      title: "Mungon dalja nga puna",
      body: a.date.toISOString().slice(0, 10),
      dedupeKey: "open:" + a.id,
      link: "/attendance",
    });
  return { vehicles, stock, maintenance, overdue: overdue.length, missingCheckouts: open.length };
}
