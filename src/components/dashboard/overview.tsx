import { AlertTriangle, Boxes, Car, ClipboardCheck, PackageOpen, Users } from "lucide-react";
import type { getDashboardData } from "@/server/dashboard";
import { sq } from "@/lib/i18n/sq";
import styles from "./dashboard.module.css";

type Stats = Awaited<ReturnType<typeof getDashboardData>>["stats"];
const labels = sq.dashboard;

export function Workforce({ stats }: { stats: Stats }) {
  const { totalEmployees, activeEmployees, onLeave } = stats;
  const total = totalEmployees || 1;
  const active = (activeEmployees / total) * 100;
  const leave = (onLeave / total) * 100;

  return (
    <section className={styles.workforce}>
      <h2 className="flex items-center gap-2 text-base font-bold">
        <Users size={18} /> Ekipi
        <span className="ml-auto text-xs font-medium text-white/75">{sq.common.today}</span>
      </h2>
      <div className={styles.dial}>
        <svg viewBox="0 0 160 160" aria-hidden="true">
          <defs>
            <mask id="team-ticks">
              <circle cx="80" cy="80" r="68" pathLength="100" stroke="white" strokeWidth="24" strokeDasharray=".67 .33" fill="none" />
            </mask>
          </defs>
          <g transform="rotate(-90 80 80)" mask="url(#team-ticks)" fill="none" strokeWidth="22">
            <circle cx="80" cy="80" r="68" stroke="#42635d" />
            <circle cx="80" cy="80" r="68" stroke="var(--mint)" pathLength="100" strokeDasharray={`${active} 100`} />
            <circle cx="80" cy="80" r="68" stroke="var(--apricot)" pathLength="100" strokeDashoffset={-active} strokeDasharray={`${leave} 100`} />
          </g>
        </svg>
        <strong>{totalEmployees}</strong>
        <span>{labels.totalEmployees}</span>
      </div>
      <dl className="flex justify-between gap-4 border-t border-white/15 pt-3">
        <div className="flex items-center gap-2">
          <dt><i className="bg-[var(--mint)]" />{labels.activeEmployees}</dt>
          <dd>{activeEmployees}</dd>
        </div>
        <div className="flex items-center gap-2">
          <dt><i className="bg-[var(--apricot)]" />{labels.onLeave}</dt>
          <dd>{onLeave}</dd>
        </div>
      </dl>
    </section>
  );
}

export function Operations({ stats }: { stats: Stats }) {
  const items = [
    { label: labels.pendingRequests, value: stats.pendingRequests, icon: ClipboardCheck, hint: stats.pendingRequests ? labels.needsReview : sq.common.allClear },
    { label: labels.vehicles, value: stats.vehicles, icon: Car, warning: stats.vehiclesAttention, hint: `${stats.vehiclesAttention} ${sq.common.attention.toLowerCase()}` },
    { label: labels.vehiclesAttention, value: stats.vehiclesAttention, icon: AlertTriangle, danger: true, hint: sq.common.thisMonth },
    { label: labels.lowStock, value: stats.lowStock, icon: Boxes, hint: `${stats.pendingInventory} ${labels.pendingInventory.toLowerCase()}` },
    { label: labels.pendingInventory, value: stats.pendingInventory, icon: PackageOpen, hint: sq.common.needsAction },
  ];
  return (
    <dl className={styles.operations}>
      {items.map(({ label, value, icon: Icon, hint, danger, warning = value }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>
            <Icon size={19} aria-hidden color={warning ? (danger ? "var(--danger)" : "var(--warning)") : "var(--primary)"} />
            {value}
          </dd>
          <dd>{hint}</dd>
        </div>
      ))}
    </dl>
  );
}
