import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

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
    <Card className="animate-rise">
      <CardContent className="pt-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]">{label}</p>
            <p className="mt-2 text-[28px] font-semibold leading-none tracking-[-0.04em] text-[var(--ink)]">{value}</p>
            {hint ? <p className="mt-2 text-[13px] text-[var(--muted)]">{hint}</p> : null}
          </div>
          <div
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-xl",
              tone === "danger" && "bg-[#f8eeee] text-[var(--danger)]",
              tone === "warning" && "bg-[#fbf3e8] text-[var(--warning)]",
              tone === "success" && "bg-[#eef6f1] text-[var(--success)]",
              tone === "default" && "bg-[var(--soft)] text-[var(--primary)]",
            )}
          >
            <Icon className="h-4 w-4" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
