export type ComplianceStatus = "VALID" | "EXPIRING_SOON" | "EXPIRED";

export function daysUntil(date: Date | string | null | undefined) {
  if (!date) return null;
  const d = typeof date === "string" ? new Date(date) : date;
  return Math.ceil((d.getTime() - Date.now()) / 86_400_000);
}

export function complianceStatus(
  expiresAt: Date | string | null | undefined,
  warningDays: number[] = [30, 14, 7, 1],
): ComplianceStatus | null {
  const days = daysUntil(expiresAt);
  if (days === null) return null;
  if (days < 0) return "EXPIRED";
  const horizon = warningDays.length > 0 ? Math.max(...warningDays) : 30;
  if (days <= horizon) return "EXPIRING_SOON";
  return "VALID";
}

export function vehicleCompliance(
  vehicle: {
    registrationExpiresAt?: Date | string | null;
    insuranceExpiresAt?: Date | string | null;
    inspectionExpiresAt?: Date | string | null;
    roadTaxExpiresAt?: Date | string | null;
  },
  warningDays: number[] = [30, 14, 7, 1],
) {
  return {
    registration: complianceStatus(vehicle.registrationExpiresAt, warningDays),
    insurance: complianceStatus(vehicle.insuranceExpiresAt, warningDays),
    inspection: complianceStatus(vehicle.inspectionExpiresAt, warningDays),
    roadTax: complianceStatus(vehicle.roadTaxExpiresAt, warningDays),
  };
}
