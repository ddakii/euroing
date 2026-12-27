"use client";

import { useEffect, useState, useRef } from "react";
import { Print } from "@/components/work/print";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { TableSkeleton } from "@/components/shared/loading-skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { TableShell } from "@/components/ui/table-shell";
import { formatMoney } from "@/lib/money";
import { sq } from "@/lib/i18n/sq";

type Summary = {
  employees: { total: number; active: number; onLeave: number };
  attendance: { present: number; absent: number; late: number };
  vacation: { pending: number; approved: number; days: number };
  payments: { count: number; netCents: number; paidCount: number };
  inventory: { items: number; lowStock: number };
  compliance: { expired: number; expiring: number };
  maintenance: { count: number; costCents: number };
};

const TYPES = [
  { id: "departments", label: "Performanca dhe kostot sipas departamentit" },
  { id: "trend", label: "Tendenca e prezencës" },
  { id: "overtime", label: "Puna jashtë orarit" },
  { id: "availability", label: "Disponueshmëria" },
  { id: "payments", label: sq.reports.payments },
  { id: "employees", label: sq.reports.employees },
  { id: "attendance", label: sq.reports.attendance },
  { id: "absence", label: sq.reports.absence },
  { id: "vacation", label: sq.reports.vacation },
  { id: "inventory", label: sq.reports.inventory },
  { id: "inventoryUsage", label: sq.reports.inventoryUsage },
  { id: "compliance", label: sq.reports.compliance },
  { id: "vehicleMaintenance", label: sq.reports.vehicleMaintenance },
  { id: "maintenanceCosts", label: sq.reports.maintenanceCosts },
] as const;

const fields: Record<string, string> = {
  employee: "Punonjësi",
  department: "Departamenti",
  staff: "Punonjës",
  minutes: "Minuta",
  tasks: "Detyra",
  completed: "Përfunduar",
  gross: "Bruto",
  shifts: "Turne",
  available: "Ditë të lira",
  unavailable: "Ditë të padisponueshme",
  leaveDays: "Ditë leje",
  number: "Numri",
  name: "Emri",
  position: "Pozicioni",
  status: "Statusi",
  date: "Data",
  present: "Prezentë",
  absent: "Mungojnë",
  late: "Me vonesë",
  overtime: "Shtesë (min)",
  lateMinutes: "Vonesë (min)",
  earlyMinutes: "Dalje herët (min)",
  type: "Lloji",
  start: "Fillimi",
  end: "Fundi",
  days: "Ditë",
  period: "Periudha",
  bonus: "Bonus",
  deduction: "Zbritje",
  net: "Neto",
  category: "Kategoria",
  quantity: "Sasia",
  minimum: "Minimumi",
  cost: "Kosto",
  item: "Artikulli",
  change: "Ndryshimi",
  reason: "Arsyeja",
  plate: "Targa",
  registration: "Regjistrimi",
  insurance: "Sigurimi",
  inspection: "Kontrolli teknik",
  vehicle: "Automjeti",
  vendor: "Furnitori",
};
function label(key: string) {
  const [field] = key.split(" ");
  return (fields[field] ?? field) + key.slice(field.length);
}
function display(key: string, value: string | number | null) {
  if (typeof value !== "string") return value;
  if (["status", "registration", "insurance", "inspection"].includes(key) && Object.hasOwn(sq.status, value))
    return sq.status[value as keyof typeof sq.status];
  if (key === "type" && Object.hasOwn(sq.timeOff, value)) return sq.timeOff[value as keyof typeof sq.timeOff];
  return value;
}

function exportCsv(filename: string, rows: Record<string, string | number | null>[]) {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const csv = [
    headers.map(label).map(esc).join(","),
    ...rows.map((row) =>
      headers
        .map((h) =>
          typeof row[h] === "number"
            ? String(row[h])
            : esc(String(display(h, row[h]) ?? "").replace(/^\s*[=+@-]/, "'$&")),
        )
        .join(","),
    ),
  ].join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export default function ReportsPage() {
  const [caption, setCaption] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [type, setType] = useState("payments");
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [rows, setRows] = useState<Record<string, string | number | null>[]>([]);
  const [currency, setCurrency] = useState("EUR");

  const latest = useRef(0);
  async function load() {
    const id = ++latest.current;
    try {
      setLoading(true);
      const params = new URLSearchParams({ type });
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      const res = await fetch(`/api/reports?${params}`);
      const json = await res.json();
      if (id !== latest.current) return;
      if (json.ok) {
        setSummary(json.data.summary);
        setRows(
          json.data.rows.map((row: Record<string, string | number | null>) =>
            Object.fromEntries(
              Object.entries(row).map(([k, v]) =>
                k.endsWith("Cents") && typeof v === "number"
                  ? [k.slice(0, -5) + " (" + json.data.currency + ")", v / 100]
                  : [k, v],
              ),
            ),
          ),
        );
        setCurrency(json.data.currency);
        setCaption(
          TYPES.find((t) => t.id === type)?.label +
            " · " +
            json.data.from.slice(0, 10) +
            " — " +
            json.data.to.slice(0, 10),
        );
      } else {
        setRows([]);
        setSummary(null);
        setCaption("");
        toast.error(json.error.message);
      }
    } catch {
      if (id === latest.current) {
        setRows([]);
        setSummary(null);
        setCaption("");
        toast.error("Raporti nuk u ngarkua. Provoni përsëri.");
      }
    } finally {
      if (id === latest.current) setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type]);

  const headers = rows[0] ? Object.keys(rows[0]) : [];

  return (
    <div>
      <PageHeader
        title={sq.reports.title}
        actions={
          <>
            <Print />
            <Button
              disabled={!rows.length || loading}
              onClick={async () => {
                try {
                  const { default: write } = await import("write-excel-file/browser");
                  await write([headers.map(label), ...rows.map((row) => headers.map((k) => display(k, row[k])))], {
                    columns: headers.map((h) => ({
                      width: Math.max(
                        16,
                        label(h).length + 4,
                        ["name", "employee", "department", "item", "reason"].includes(h) ? 30 : 0,
                      ),
                    })),
                  }).toFile("Ekipix-" + type + ".xlsx");
                } catch {
                  toast.error("Eksporti dështoi.");
                }
              }}
            >
              Excel
            </Button>
            <Button
              disabled={!rows.length || loading}
              variant="outline"
              onClick={() => exportCsv(`raport-${type}.csv`, rows)}
            >
              {sq.common.exportCsv}
            </Button>
          </>
        }
      />

      <div className="no-print mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_2fr_auto]">
        <Input aria-label="Nga data" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input aria-label="Deri më" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        <select
          aria-label="Lloji i raportit"
          className="h-10 rounded-[10px] border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-sm"
          value={type}
          onChange={(e) => setType(e.target.value)}
        >
          {TYPES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
        <Button variant="outline" onClick={() => void load()}>
          {sq.common.filters}
        </Button>
      </div>

      {summary ? (
        <div className="ek-metrics ek-costs">
          <Stat label={sq.reports.employees} value={summary.employees.total} />
          <Stat label={sq.reports.payments} value={formatMoney(summary.payments.netCents, currency)} />
          <Stat label={sq.reports.absence} value={summary.attendance.absent} />
          <Stat label={sq.reports.maintenanceCosts} value={formatMoney(summary.maintenance.costCents, currency)} />
        </div>
      ) : null}

      <h2 className="mb-4 text-base font-bold">{caption}</h2>
      {!loading && type === "trend" && rows.length > 0 && (
        <div className="ek-panel mb-4">
          <h2>Prezentë / Mungojnë</h2>
          <div className="mt-5 flex gap-2 overflow-x-auto">
            {rows.map((r) => {
              const total = Math.max(1, Number(r.present) + Number(r.absent));
              return (
                <div className="flex h-40 min-w-12 flex-1 flex-col justify-end text-center text-xs" key={r.date}>
                  <span>
                    {r.present} / {r.absent}
                  </span>
                  <div className="mx-auto w-5 bg-[#ed995d]" style={{ height: (100 * Number(r.absent)) / total }} />
                  <div
                    className="mx-auto w-5 bg-[var(--primary)]"
                    style={{ height: (100 * Number(r.present)) / total }}
                  />
                  <span>{String(r.date).slice(5)}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
      {loading ? (
        <TableSkeleton />
      ) : rows.length === 0 ? (
        <EmptyState title={sq.common.empty} />
      ) : (
        <TableShell>
          <table>
            <thead>
              <tr>
                {headers.map((h) => (
                  <th key={h}>{label(h)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i}>
                  {headers.map((h) => (
                    <td key={h}>
                      {h.includes(" (") && typeof row[h] === "number"
                        ? formatMoney(Math.round(Number(row[h]) * 100), currency)
                        : String(display(h, row[h]) ?? "")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </TableShell>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <Card>
      <CardContent className="pt-5">
        <p className="text-xs text-slate-500">{label}</p>
        <p className="mt-1 text-2xl font-semibold text-[var(--ink)]">{value}</p>
      </CardContent>
    </Card>
  );
}
