"use client";

import { useEffect, useState } from "react";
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

function exportCsv(filename: string, rows: Record<string, string | number | null>[]) {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const csv = [
    headers.map(esc).join(","),
    ...rows.map((row) => headers.map((h) => esc(String(row[h] ?? ""))).join(",")),
  ].join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
}

export default function ReportsPage() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [type, setType] = useState("payments");
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [rows, setRows] = useState<Record<string, string | number | null>[]>([]);
  const [currency, setCurrency] = useState("EUR");

  async function load() {
    setLoading(true);
    const params = new URLSearchParams({ type });
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    const res = await fetch(`/api/reports?${params}`);
    const json = await res.json();
    if (json.ok) {
      setSummary(json.data.summary);
      setRows(json.data.rows);
      setCurrency(json.data.currency);
    }
    setLoading(false);
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type]);

  const headers = rows[0] ? Object.keys(rows[0]) : [];

  return (
    <div>
      <PageHeader
        title={sq.reports.title}
        actions={
          <Button variant="outline" onClick={() => exportCsv(`raport-${type}.csv`, rows)}>
            {sq.common.exportCsv}
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        <select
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
        <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label={sq.reports.employees} value={summary.employees.total} />
          <Stat label={sq.reports.payments} value={formatMoney(summary.payments.netCents, currency)} />
          <Stat label={sq.reports.absence} value={summary.attendance.absent} />
          <Stat label={sq.reports.maintenanceCosts} value={formatMoney(summary.maintenance.costCents, currency)} />
        </div>
      ) : null}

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
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i}>
                  {headers.map((h) => (
                    <td key={h}>{String(row[h] ?? "")}</td>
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
