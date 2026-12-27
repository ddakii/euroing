"use client";
import { workspaceFetch } from "@/lib/workspace-fetch";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Pagination } from "@/components/work/pagination";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { TableSkeleton } from "@/components/shared/loading-skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { KpiCard } from "@/components/ui/kpi-card";
import { Car, AlertTriangle, Wrench, CircleCheck } from "lucide-react";
import { sq } from "@/lib/i18n/sq";

type Compliance = {
  registration: string | null;
  insurance: string | null;
  inspection: string | null;
};

type Vehicle = {
  id: string;
  vehicleNumber: string;
  make: string;
  model: string;
  year: number;
  licensePlate: string;
  mileage: number;
  status: string;
  compliance: Compliance;
  assignedTo: { firstName: string; lastName: string } | null;
};

export default function VehiclesPage() {
  const [items, setItems] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [canManage, setCanManage] = useState(false);
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({
    make: "",
    model: "",
    year: String(new Date().getFullYear()),
    licensePlate: "",
    mileage: "0",
    registrationExpiresAt: "",
    insuranceExpiresAt: "",
    inspectionExpiresAt: "",
  });

  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("");
  const filtered = items.filter(
    (v) =>
      (!filter || v.status === filter) &&
      [v.vehicleNumber, v.make, v.model, v.licensePlate].join(" ").toLowerCase().includes(q.trim().toLowerCase()),
  );
  const [paging, setPaging] = useState({ total: 0, page: 1, take: 100 });
  async function load(next = 1) {
    setLoading(true);
    const res = await workspaceFetch("/api/vehicles?take=100&page=" + next);
    const json = await res.json();
    if (json.ok) setPaging({ total: json.data.total, page: json.data.page, take: json.data.take });
    if (json.ok) setItems(json.data.items);
    setLoading(false);
  }

  useEffect(() => {
    workspaceFetch("/api/me")
      .then((r) => r.json())
      .then((j) => setCanManage(j.ok && ["SUPER_ADMIN", "ADMIN"].includes(j.data.role)));
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const res = await workspaceFetch("/api/vehicles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        year: Number(form.year),
        mileage: Number(form.mileage),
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
        title={sq.vehicles.title}
        actions={canManage ? <Button onClick={() => setShow((v) => !v)}>{sq.vehicles.add}</Button> : null}
      />

      {(() => {
        const active = items.filter((v) => v.status === "ACTIVE").length;
        const maint = items.filter((v) => v.status === "MAINTENANCE").length;
        const attention = items.filter((v) =>
          [v.compliance.registration, v.compliance.insurance, v.compliance.inspection].some(
            (s) => s === "EXPIRED" || s === "EXPIRING_SOON",
          ),
        ).length;
        return (
          <div className="ek-metrics">
            <KpiCard icon={Car} label={sq.vehicles.fleet} value={items.length} />
            <KpiCard icon={CircleCheck} label={sq.vehicles.activeFleet} value={active} tone="success" />
            <KpiCard
              icon={Wrench}
              label={sq.vehicles.inMaintenance}
              value={maint}
              tone={maint ? "warning" : "default"}
            />
            <KpiCard
              icon={AlertTriangle}
              label={sq.common.attention}
              value={attention}
              tone={attention ? "danger" : "default"}
            />
          </div>
        );
      })()}

      {show ? (
        <Card className="mb-6">
          <CardContent className="pt-5">
            <form onSubmit={create} className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Marka</Label>
                <Input required value={form.make} onChange={(e) => setForm({ ...form, make: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Modeli</Label>
                <Input required value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Viti</Label>
                <Input
                  type="number"
                  required
                  value={form.year}
                  onChange={(e) => setForm({ ...form, year: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{sq.vehicles.plate}</Label>
                <Input
                  required
                  value={form.licensePlate}
                  onChange={(e) => setForm({ ...form, licensePlate: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{sq.vehicles.registration}</Label>
                <Input
                  type="date"
                  value={form.registrationExpiresAt}
                  onChange={(e) => setForm({ ...form, registrationExpiresAt: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{sq.vehicles.insurance}</Label>
                <Input
                  type="date"
                  value={form.insuranceExpiresAt}
                  onChange={(e) => setForm({ ...form, insuranceExpiresAt: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{sq.vehicles.inspection}</Label>
                <Input
                  type="date"
                  value={form.inspectionExpiresAt}
                  onChange={(e) => setForm({ ...form, inspectionExpiresAt: e.target.value })}
                />
              </div>
              <div className="flex items-end">
                <Button type="submit">{sq.common.save}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <div className="mb-5 grid gap-3 sm:grid-cols-[1fr_auto]">
        <Input
          type="search"
          value={q}
          placeholder="Kërko sipas targës, markës ose modelit"
          onChange={(e) => setQ(e.target.value)}
        />
        <select aria-label="Gjendja" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">Të gjitha automjetet</option>
          {[...new Set(items.map((v) => v.status))].map((v) => (
            <option key={v} value={v}>
              {sq.status[v as keyof typeof sq.status] ?? v}
            </option>
          ))}
        </select>
      </div>
      <Pagination {...paging} onChange={load} />
      {loading ? (
        <TableSkeleton />
      ) : filtered.length === 0 ? (
        <EmptyState title={sq.vehicles.empty} />
      ) : (
        <section className="ek-panel">
          <h2>Flota · {filtered.length}</h2>
          {filtered.map((v) => (
            <Link key={v.id} href={"/vehicles/" + v.id} className="ek-fleet">
              <div>
                <b>
                  {v.make} {v.model}
                </b>
                <p>
                  {v.vehicleNumber} · {v.licensePlate}
                </p>
              </div>
              <div>
                <b>{v.assignedTo ? v.assignedTo.firstName + " " + v.assignedTo.lastName : "Pa drejtues"}</b>
                <p>{v.mileage} km</p>
              </div>
              <div className="flex flex-wrap gap-3">
                {(
                  [
                    [sq.vehicles.registration, v.compliance.registration],
                    [sq.vehicles.insurance, v.compliance.insurance],
                    [sq.vehicles.inspection, v.compliance.inspection],
                  ] as const
                ).map(([label, status]) => (
                  <div key={label}>
                    <p>{label}</p>
                    {status ? <StatusBadge status={status} /> : "—"}
                  </div>
                ))}
              </div>
              <StatusBadge status={v.status} />
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}
