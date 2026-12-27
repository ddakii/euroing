export const dayMs = 86400000;
export const isoDay = (date: Date) => date.toISOString().slice(0, 10);
export const minuteLabel = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0");
export function localMinute(at: Date, timezone: string) {
  const [h, m] = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(at)
    .split(":")
    .map(Number);
  return h * 60 + m;
}
export function workMetrics(
  row: { clockIn: Date | null; clockOut: Date | null; totalMinutes: number | null },
  shift: { startMinute: number; endMinute: number } | undefined,
  daily: number,
  timezone: string,
) {
  const scheduled = shift ? shift.endMinute - shift.startMinute : daily;
  return {
    overtime: Math.max(0, (row.totalMinutes ?? 0) - scheduled),
    late: shift && row.clockIn ? Math.max(0, localMinute(row.clockIn, timezone) - shift.startMinute) : 0,
    early:
      shift &&
      row.clockOut &&
      row.clockIn &&
      +row.clockOut - +row.clockIn < 86400000 &&
      localMinute(row.clockOut, timezone) >= localMinute(row.clockIn, timezone)
        ? Math.max(0, shift.endMinute - localMinute(row.clockOut, timezone))
        : 0,
  };
}
export function payroll(base: number, bonus: number, minutes: number, rate: number, deductions: number) {
  const overtime = Math.round((minutes * rate) / 60);
  const gross = base + bonus + overtime;
  return { gross, net: gross - deductions, overtime };
}
export const stages = { TODO: "Për të bërë", DOING: "Në punë", DONE: "Përfunduar" };
export const kinds = { SHIFT: "Turn", AVAILABLE: "I lirë", UNAVAILABLE: "I padisponueshëm", CANCELLED: "Anuluar" };
