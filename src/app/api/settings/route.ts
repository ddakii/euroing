import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { handleError, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { settingsUpdateSchema } from "@/lib/validations/modules";
import { writeAudit } from "@/lib/audit";

export async function GET() {
  try {
    const user = await requireUser();
    requirePermission(user.role, "settings.view");
    const company = await db.company.findUniqueOrThrow({ where: { id: user.companyId } });
    return ok(company);
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "settings.manage");
    const body = settingsUpdateSchema.parse(await request.json());

    const updated = await db.company.update({
      where: { id: user.companyId },
      data: {
        dailyMinutes: body.dailyMinutes,
        overtimeRateCents: body.overtimeRateCents,
        name: body.name,
        address: body.address,
        phone: body.phone,
        email: body.email,
        timezone: body.timezone,
        currency: body.currency,
        dateFormat: body.dateFormat,
        vacationAllowanceDays: body.vacationAllowanceDays,
        vehicleWarningDays: body.vehicleWarningDays,
        inventoryAlertEnabled: body.inventoryAlertEnabled,
      },
    });

    await writeAudit({
      companyId: user.companyId,
      userId: user.id,
      action: "settings.updated",
      entity: "Company",
      entityId: updated.id,
      ip: request.headers.get("x-forwarded-for"),
    });

    return ok(updated);
  } catch (error) {
    return handleError(error);
  }
}
