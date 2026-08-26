export function complianceStatus(expiresAt: Date | null, now = new Date(), soonDays = 30) {
  if (!expiresAt) return "VALID";
  const days = Math.ceil((expiresAt.getTime() - now.getTime()) / 86_400_000);
  if (days < 0) return "EXPIRED";
  if (days <= soonDays) return "EXPIRING_SOON";
  return "VALID";
}

export function reminderDaysLeft(expiresAt: Date, now: Date, windows: number[]) {
  const days = Math.ceil((expiresAt.getTime() - now.getTime()) / 86_400_000);
  if (days < 0) return 0;
  return windows.find((w) => w === days) ?? null;
}
