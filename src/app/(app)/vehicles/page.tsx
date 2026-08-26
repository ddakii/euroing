"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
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

  async function load() {
    setLoading(true);
    const res = await fetch("/api/vehicles?take=100");
    const json = await res.json();
    if (json.ok) setItems(json.data.items);
    setLoading(false);
  }

  useEffect(() => {
    fetch("/api/me")
      .then((r) => r.json())
      .then((j) => setCanManage(j.ok && ["SUPER_ADMIN", "ADMIN"].includes(j.data.role)));
    void load();
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/vehicles", {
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
          <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard icon={Car} label={sq.vehicles.fleet} value={items.length} />
            <KpiCard icon={CircleCheck} label={sq.vehicles.activeFleet} value={active} tone="success" />
            <KpiCard icon={Wrench} label={sq.vehicles.inMaintenance} value={maint} tone={maint ? "warning" : "default"} />
            <KpiCard icon={AlertTriangle} label={sq.common.attention} value={attention} tone={attention ? "danger" : "default"} />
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
                <Input type="number" required value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>{sq.vehicles.plate}</Label>
                <Input required value={form.licensePlate} onChange={(e) => setForm({ ...form, licensePlate: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>{sq.vehicles.registration}</Label>
                <Input type="date" value={form.registrationExpiresAt} onChange={(e) => setForm({ ...form, registrationExpiresAt: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>{sq.vehicles.insurance}</Label>
                <Input type="date" value={form.insuranceExpiresAt} onChange={(e) => setForm({ ...form, insuranceExpiresAt: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>{sq.vehicles.inspection}</Label>
                <Input type="date" value={form.inspectionExpiresAt} onChange={(e) => setForm({ ...form, inspectionExpiresAt: e.target.value })} />
              </div>
              <div className="flex items-end">
                <Button type="submit">{sq.common.save}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {loading ? (
        <TableSkeleton />
      ) : items.length === 0 ? (
        <EmptyState title={sq.vehicles.empty} />
      ) : (
        <>
        {items.some((v) =>
          [v.compliance.registration, v.compliance.insurance, v.compliance.inspection].some((s) => s === "EXPIRED" || s === "EXPIRING_SOON"),
        ) ? (
          <div className="mb-6 space-y-3">
            <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--ink)]">{sq.vehicles.compliance}</h2>
            <div className="grid gap-3 md:grid-cols-2">
              {items
                .filter((v) =>
                  [v.compliance.registration, v.compliance.insurance, v.compliance.inspection].some(
                    (s) => s === "EXPIRED" || s === "EXPIRING_SOON",
                  ),
                )
                .map((v) => (
                  <Link
                    key={`comp-${v.id}`}
                    href={`/vehicles/${v.id}`}
                    className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]"
                  >
                    <p className="font-semibold text-[var(--ink)]">
                      {v.make} {v.model}
                    </p>
                    <p className="text-sm text-[var(--muted)]">{v.licensePlate}</p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {v.compliance.registration ? <StatusBadge status={v.compliance.registration} /> : null}
                      {v.compliance.insurance ? <StatusBadge status={v.compliance.insurance} /> : null}
                      {v.compliance.inspection ? <StatusBadge status={v.compliance.inspection} /> : null}
                    </div>
                  </Link>
                ))}
            </div>
          </div>
        ) : null}

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((v) => (
            <Link
              key={v.id}
              href={`/vehicles/${v.id}`}
              className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)] transition-all hover:-translate-y-0.5 hover:shadow-[var(--shadow-hover)]"
            >
              <div className="mb-4 flex items-start justify-between gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--soft)]">
                  <Car className="h-5 w-5 text-[var(--ink)]" />
                </div>
                <StatusBadge status={v.status} />
              </div>
              <p className="text-lg font-semibold tracking-[-0.02em] text-[var(--ink)]">
                {v.make} {v.model}
              </p>
              <p className="mt-1 text-sm text-[var(--muted)]">
                {v.vehicleNumber} · {v.licensePlate}
              </p>
              <p className="mt-3 text-[13px] text-[var(--muted)]">
                {sq.vehicles.assignedTo}: {v.assignedTo ? `${v.assignedTo.firstName} ${v.assignedTo.lastName}` : "—"}
              </p>
              <p className="text-[13px] text-[var(--muted)]">
                {sq.vehicles.mileage}: {v.mileage}
              </p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {v.compliance.registration ? <StatusBadge status={v.compliance.registration} /> : null}
                {v.compliance.insurance ? <StatusBadge status={v.compliance.insurance} /> : null}
                {v.compliance.inspection ? <StatusBadge status={v.compliance.inspection} /> : null}
              </div>
            </Link>
          ))}
        </div>
        </>
      )}
    </div>
  );
}
