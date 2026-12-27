import { db } from "@/lib/db";
import { workMetrics, isoDay } from "@/lib/work";
export async function withHours<
  T extends {
    employeeId: string;
    date: Date;
    clockIn: Date | null;
    clockOut: Date | null;
    totalMinutes: number | null;
  },
>(items: T[], companyId: string, timezone: string) {
  const [config, shifts] = await Promise.all([
    db.company.findUniqueOrThrow({ where: { id: companyId }, select: { dailyMinutes: true } }),
    db.workShift.findMany({
      where: {
        kind: "SHIFT",
        employee: { companyId },
        employeeId: { in: [...new Set(items.map((a) => a.employeeId))] },
        date: { in: [...new Set(items.map((a) => isoDay(a.date)))].map((d) => new Date(d)) },
      },
    }),
  ]);
  const index = new Map(shifts.map((s) => [s.employeeId + isoDay(s.date), s]));
  return items.map((a) => ({
    ...a,
    ...workMetrics(a, index.get(a.employeeId + isoDay(a.date)), config.dailyMinutes, timezone),
  }));
}
