import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { isAdminRole } from "@/lib/auth/permissions";
import { toCompanyDate } from "@/lib/timezone";
import { ok, handleError } from "@/lib/api";
import { db } from "@/lib/db";

export async function GET(request: Request) {
  try {
    const { companyId, timezone, role } = await requireUser();
    if (!isAdminRole(role)) throw new Error("FORBIDDEN");
    const day = z.iso
      .date()
      .parse(new URL(request.url).searchParams.get("date") || toCompanyDate(new Date(), timezone));
    const today = day === toCompanyDate(new Date(), timezone);
    const date = new Date(day);
    const monday = new Date(date);
    monday.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
    const first = new Date(day.slice(0, 7) + "-01");
    const end = new Date(first);
    end.setUTCMonth(first.getUTCMonth() + 1);
    const weekEnd = new Date(+monday + 7 * 86400000);
    const [workers, rejections] = await Promise.all([
      db.employee.findMany({
        where: { companyId },
        orderBy: { lastName: "asc" },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          employeeNumber: true,
          department: { select: { name: true } },
          workplace: { select: { name: true } },
          attendance: {
            where: {
              companyId,
              OR: [
                {
                  date: {
                    gte: first < monday ? first : monday,
                    lt: end > weekEnd ? end : weekEnd,
                  },
                },
                ...(today ? [{ clockIn: { not: null }, clockOut: null }] : []),
              ],
            },
            orderBy: { date: "desc" },
            select: {
              date: true,
              clockIn: true,
              clockOut: true,
              totalMinutes: true,
              workplace: { select: { name: true } },
              checkInGps: true,
            },
          },
        },
      }),
      db.attendanceRejection.findMany({
        where: {
          employee: { companyId },
          createdAt: { gte: new Date(Date.now() - 30 * 86400000) },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
    ]);
    const rows = workers.map(({ attendance, workplace, ...worker }) => {
      const selected = attendance.find((a) => +a.date === +date);
      const current = (today ? attendance.find((a) => a.clockIn && !a.clockOut) : undefined) ?? selected;
      const minutes = (a: (typeof attendance)[number]) =>
        a.totalMinutes ?? (a.clockIn && !a.clockOut ? Math.max(0, Math.floor((Date.now() - +a.clockIn) / 60000)) : 0);
      const total = (start: Date, stop: Date) =>
        attendance.reduce((sum, a) => sum + (a.date >= start && a.date < stop ? minutes(a) : 0), 0);
      return {
        ...worker,
        workplace: current?.workplace ?? workplace,
        clockIn: current?.clockIn,
        clockOut: current?.clockOut,
        distance: (current?.checkInGps as { distance: number } | null)?.distance,
        daily: selected ? minutes(selected) : 0,
        weekly: total(monday, weekEnd),
        monthly: total(first, end),
      };
    });
    return ok({ day, rows, rejections, timezone });
  } catch (error) {
    return handleError(error);
  }
}
