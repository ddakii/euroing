import type { LucideIcon } from "lucide-react";

export function KpiCard({
  icon: Icon,
  label,
  value,
  hint,
  tone = "default",
}: {
  icon: LucideIcon;
  label: string;
  value: string | number;
  hint?: string;
  tone?: "default" | "warning" | "danger" | "success";
}) {
  return (
    <div className="ek-metric" data-tone={tone}>
      <div>
        <Icon size={16} aria-hidden />
        {label}
      </div>
      <strong>{value}</strong>
      {hint && <p>{hint}</p>}
    </div>
  );
}
