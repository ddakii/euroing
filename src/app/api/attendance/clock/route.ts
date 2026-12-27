import { localMinute } from "@/lib/work";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser, type AuthUser } from "@/lib/auth/session";
import { rateLimit } from "@/lib/auth/rate-limit";
import { ok, fail, handleError } from "@/lib/api";
import { toCompanyDate } from "@/lib/timezone";
import { evaluate, fix, denied } from "@/lib/geofence";
import type { Prisma } from "@prisma/client";

async function state(tx: Prisma.TransactionClient, user: AuthUser, now: Date) {
  const { employeeId, companyId } = user;
  if (!employeeId) throw new Error("FORBIDDEN");
  const employee = await tx.employee.findFirst({
    where: { id: employeeId, companyId, userId: user.id, status: "ACTIVE" },
    include: { workplace: true },
  });
  if (!employee) throw new Error("FORBIDDEN");
  const date = new Date(toCompanyDate(now, user.timezone));
  const where = { employeeId, companyId };
  const open = await tx.attendance.findFirst({
    where: { ...where, clockIn: { not: null }, clockOut: null },
    orderBy: { date: "desc" },
  });
  const record = open ?? (await tx.attendance.findFirst({ where: { ...where, date } }));
  const site = employee.workplace;
  return {
    date,
    record,
    site: site?.companyId === companyId && !site.deletedAt ? site : null,
    open,
  };
}

export async function GET() {
  try {
    const user = await requireUser();
    const { record, site, date } = await state(db, user, new Date());
    return ok({
      site,
      timezone: user.timezone,
      overnight: !!record && +record.date !== +date,
      clockIn: record?.clockIn,
      clockOut: record?.clockOut,
      totalMinutes: record?.totalMinutes,
    });
  } catch (error) {
    return handleError(error);
  }
}

const input = z.object({ action: z.enum(["in", "out", "preview"]), point: fix.nullable() }).strict();
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const { employeeId, companyId } = user;
    if (!employeeId) throw new Error("FORBIDDEN");
    if (!rateLimit("gps:" + employeeId, 20, 60000).ok) return fail("Provoni përsëri pas një minute.", 429);
    if (!request.headers.get("content-type")?.startsWith("application/json")) return fail(denied);
    const parsed = input.safeParse(await request.json().catch(() => null));
    return await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Employee" WHERE id = ${employeeId} FOR UPDATE`;
      const now = new Date();
      const { record, site, date, open } = await state(tx, user, now);
      const action = parsed.data?.action ?? "invalid";
      const reject = async (reason: string, result?: ReturnType<typeof evaluate>) => {
        if (action !== "preview")
          await tx.attendanceRejection.create({
            data: { employeeId, reason, action },
          });
        return Response.json({ ok: false, error: { message: reason }, result }, { status: 422 });
      };
      if (!parsed.data?.point) return reject(denied);
      if (!site) return reject("Nuk keni lokacion të caktuar.");
      if (!site.active) return reject("Lokacioni nuk është aktiv.");
      const point = parsed.data.point;
      const result = evaluate(site, point, now.getTime(), action === "out");
      if (result.error) return reject(result.error, result);
      if (action === "preview") return ok(result);
      const gps = {
        ...point,
        distance: result.distance,
        radius: site.radius,
        workplaceId: site.id,
      };
      if (action === "in") {
        if (record?.clockIn || record?.clockOut) return reject("Hyrja është regjistruar tashmë.", result);
        const data = {
          clockIn: now,
          workplaceId: site.id,
          checkInGps: gps,
          status: (await tx.workShift.findFirst({
            where: { employeeId, date, kind: "SHIFT", startMinute: { lt: localMinute(now, user.timezone) } },
          }))
            ? ("LATE" as const)
            : ("PRESENT" as const),
        };
        if (record) await tx.attendance.update({ where: { id: record.id }, data });
        else
          await tx.attendance.create({
            data: { ...data, companyId, employeeId, date },
          });
      } else {
        if (!open?.clockIn || open.clockIn > now) return reject("Nuk ka hyrje aktive.", result);
        if (open.workplaceId && open.workplaceId !== site.id)
          return reject("Lokacioni ka ndryshuar. Kontaktoni administratorin.", result);
        if ((open.checkInGps as { timestamp?: number } | null)?.timestamp === point.timestamp)
          return reject("Kërkoni lokacionin përsëri.");
        await tx.attendance.update({
          where: { id: open.id },
          data: {
            clockOut: now,
            checkOutGps: gps,
            totalMinutes: Math.round((+now - +open.clockIn) / 60000),
          },
        });
      }
      return ok(result);
    });
  } catch (error) {
    return handleError(error);
  }
}
