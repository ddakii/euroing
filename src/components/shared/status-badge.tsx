import { Badge } from "@/components/ui/badge";
import { sq } from "@/lib/i18n/sq";

const toneByStatus: Record<string, "success" | "warning" | "danger" | "info" | "brand"> = {
  ACTIVE: "success",
  PRESENT: "success",
  PAID: "success",
  APPROVED: "success",
  COMPLETED: "success",
  VALID: "success",
  PENDING: "warning",
  LATE: "warning",
  HALF_DAY: "warning",
  IN_REVIEW: "warning",
  EXPIRING_SOON: "warning",
  LOW_STOCK: "warning",
  ON_LEAVE: "info",
  DRAFT: "info",
  OPEN: "info",
  INACTIVE: "danger",
  ABSENT: "danger",
  REJECTED: "danger",
  CANCELLED: "danger",
  TERMINATED: "danger",
  EXPIRED: "danger",
  URGENT: "danger",
  MAINTENANCE: "warning",
  SOLD: "info",
};

export function StatusBadge({ status }: { status: string }) {
  const label = (sq.status as Record<string, string>)[status] ?? status;
  return <Badge tone={toneByStatus[status] ?? "info"}>{label}</Badge>;
}
