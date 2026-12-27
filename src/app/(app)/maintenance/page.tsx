"use client";
import { workspaceFetch } from "@/lib/workspace-fetch";

import { useEffect, useState } from "react";
import { Pagination } from "@/components/work/pagination";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { TableSkeleton } from "@/components/shared/loading-skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { TableShell } from "@/components/ui/table-shell";
import { formatDate } from "@/lib/timezone";
import { formatMoney, parseMoneyToCents } from "@/lib/money";
import { sq } from "@/lib/i18n/sq";

type Row = {
  id: string;
  serviceDate: string;
  serviceType: string;
  costCents: number;
  vendor: string | null;
  nextServiceDate: string | null;
  dueStatus: "overdue" | "upcoming" | "ok" | null;
  vehicle: { id: string; vehicleNumber: string; licensePlate: string };
};

type Vehicle = { id: string; vehicleNumber: string; licensePlate: string };

const selectClass =
  "h-10 w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-sm";

export default function MaintenancePage() {
  const [items, setItems] = useState<Row[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [canManage, setCanManage] = useState(false);
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({
    vehicleId: "",
    serviceDate: "",
    serviceType: "",
    cost: "",
    vendor: "",
    nextServiceDate: "",
    mileage: "",
  });

  const [due, setDue] = useState("");
  const [currency, setCurrency] = useState("EUR");
  const filtered = items.filter((i) => !due || i.dueStatus === due);
  const [paging, setPaging] = useState({ total: 0, page: 1, take: 100 });
  async function load(next = 1) {
    setLoading(true);
    const res = await workspaceFetch("/api/maintenance?take=100&page=" + next);
    const json = await res.json();
    if (json.ok) setPaging({ total: json.data.total, page: json.data.page, take: json.data.take });
    if (json.ok) setItems(json.data.items);
    setLoading(false);
  }

  useEffect(() => {
    workspaceFetch("/api/me")
      .then((r) => r.json())
      .then((j) => {
        const manage = j.ok && ["SUPER_ADMIN", "ADMIN"].includes(j.data.role);
        setCanManage(manage);
        if (j.ok) setCurrency(j.data.currency);
      });
    workspaceFetch("/api/vehicles?take=100")
      .then((r) => r.json())
      .then((j) => {
        if (j.ok) setVehicles(j.data.items);
      });
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const res = await workspaceFetch("/api/maintenance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vehicleId: form.vehicleId,
        serviceDate: form.serviceDate,
        serviceType: form.serviceType,
        costCents: parseMoneyToCents(form.cost),
        vendor: form.vendor,
        nextServiceDate: form.nextServiceDate || undefined,
        mileage: form.mileage ? Number(form.mileage) : undefined,
      }),
    });
    const json = await res.json();
    if (json.ok) {
      setShow(false);
      void load();
    }
  }

  return (
    <div>
      <PageHeader
        title={sq.maintenance.title}
        actions={canManage ? <Button onClick={() => setShow((v) => !v)}>{sq.maintenance.add}</Button> : null}
      />
      {(() => {
        const overdue = items.filter((m) => m.dueStatus === "overdue").length;
        const upcoming = items.filter((m) => m.dueStatus === "upcoming").length;
        const monthCost = items
          .filter((m) => {
            const d = new Date(m.serviceDate);
            const now = new Date();
            return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
          })
          .reduce((s, m) => s + m.costCents, 0);
        return (
          <div className="ek-metrics ek-costs">
            <div className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
              <p className="text-[12px] uppercase tracking-[0.06em] text-[var(--muted)]">{sq.maintenance.due}</p>
              <p className="mt-2 text-[28px] font-semibold text-[var(--ink)]">{overdue + upcoming}</p>
            </div>
            <div className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
              <p className="text-[12px] uppercase tracking-[0.06em] text-[var(--muted)]">{sq.maintenance.upcoming}</p>
              <p className="mt-2 text-[28px] font-semibold text-[var(--ink)]">{upcoming}</p>
            </div>
            <div className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
              <p className="text-[12px] uppercase tracking-[0.06em] text-[var(--muted)]">{sq.maintenance.overdue}</p>
              <p className="mt-2 text-[28px] font-semibold text-[var(--ink)]">{overdue}</p>
            </div>
            <div className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
              <p className="text-[12px] uppercase tracking-[0.06em] text-[var(--muted)]">{sq.inventory.cost}</p>
              <p className="mt-2 text-[28px] font-semibold text-[var(--ink)]">{formatMoney(monthCost, currency)}</p>
            </div>
          </div>
        );
      })()}

      {show ? (
        <Card className="mb-6">
          <CardContent className="pt-5">
            <form onSubmit={create} className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>{sq.nav.vehicles}</Label>
                <select
                  required
                  className={selectClass}
                  value={form.vehicleId}
                  onChange={(e) => setForm({ ...form, vehicleId: e.target.value })}
                >
                  <option value="">{sq.common.search}</option>
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.vehicleNumber} · {v.licensePlate}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>{sq.common.date}</Label>
                <Input
                  type="date"
                  required
                  value={form.serviceDate}
                  onChange={(e) => setForm({ ...form, serviceDate: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{sq.timeOff.type}</Label>
                <Input
                  required
                  value={form.serviceType}
                  onChange={(e) => setForm({ ...form, serviceType: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{sq.inventory.cost}</Label>
                <Input value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>{sq.maintenance.due}</Label>
                <Input
                  type="date"
                  value={form.nextServiceDate}
                  onChange={(e) => setForm({ ...form, nextServiceDate: e.target.value })}
                />
              </div>
              <div className="flex items-end">
                <Button type="submit">{sq.common.save}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <div className="ek-tabs mb-4">
        {[
          ["", "Të gjitha"],
          ["overdue", "Me vonesë"],
          ["upcoming", "14 ditët e ardhshme"],
        ].map(([k, v]) => (
          <button key={k} aria-current={due === k} onClick={() => setDue(k)}>
            {v}
          </button>
        ))}
      </div>
      <Pagination {...paging} onChange={load} />
      {loading ? (
        <TableSkeleton />
      ) : filtered.length === 0 ? (
        <EmptyState title={sq.maintenance.empty} />
      ) : (
        <TableShell>
          <table>
            <thead>
              <tr>
                <th>{sq.nav.vehicles}</th>
                <th>{sq.common.date}</th>
                <th>{sq.timeOff.type}</th>
                <th>{sq.inventory.cost}</th>
                <th>{sq.maintenance.due}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((m) => (
                <tr key={m.id}>
                  <td>
                    {m.vehicle.vehicleNumber} · {m.vehicle.licensePlate}
                  </td>
                  <td>{formatDate(m.serviceDate)}</td>
                  <td>{m.serviceType}</td>
                  <td>{formatMoney(m.costCents, currency)}</td>
                  <td>
                    <div className="flex flex-wrap items-center gap-2">
                      {m.dueStatus === "overdue" ? <StatusBadge status="EXPIRED" /> : null}
                      {m.dueStatus === "upcoming" ? <StatusBadge status="EXPIRING_SOON" /> : null}
                      {m.nextServiceDate ? (
                        <span className="text-xs text-[var(--muted)]">{formatDate(m.nextServiceDate)}</span>
                      ) : (
                        "—"
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableShell>
      )}
    </div>
  );
}
