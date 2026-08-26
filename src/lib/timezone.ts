export function toCompanyDate(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function formatDate(date: Date | string, timeZone = "Europe/Tirane", pattern = "dd.MM.yyyy") {
  const d = typeof date === "string" ? new Date(date) : date;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(d);

  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") map[part.type] = part.value;
  }

  return pattern
    .replace("dd", map.day ?? "")
    .replace("MM", map.month ?? "")
    .replace("yyyy", map.year ?? "");
}

export function formatDateTime(date: Date | string, timeZone = "Europe/Tirane") {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("sq-AL", {
    timeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function startOfDayUtc(date: Date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}
