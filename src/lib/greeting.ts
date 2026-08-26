import { sq } from "@/lib/i18n/sq";

export function greetingForHour(hour: number) {
  if (hour < 12) return sq.dashboard.goodMorning;
  if (hour < 18) return sq.dashboard.goodAfternoon;
  return sq.dashboard.goodEvening;
}

export function greetingNow(timeZone?: string) {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "numeric",
      hour12: false,
      timeZone: timeZone || "Europe/Tirane",
    }).format(new Date()),
  );
  return greetingForHour(Number.isFinite(hour) ? hour : new Date().getHours());
}
