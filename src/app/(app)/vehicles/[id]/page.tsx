"use client";
import { workspaceFetch } from "@/lib/workspace-fetch";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { TableSkeleton } from "@/components/shared/loading-skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TableShell } from "@/components/ui/table-shell";
import { formatDate } from "@/lib/timezone";
import { formatMoney } from "@/lib/money";
import { sq } from "@/lib/i18n/sq";

type Vehicle = {
  id: string;
  vehicleNumber: string;
  make: string;
  model: string;
  year: number;
  licensePlate: string;
  vin: string | null;
  mileage: number;
  status: string;
  registrationExpiresAt: string | null;
  insuranceExpiresAt: string | null;
  inspectionExpiresAt: string | null;
  roadTaxExpiresAt: string | null;
  compliance: {
    registration: string | null;
    insurance: string | null;
    inspection: string | null;
    roadTax: string | null;
  };
  department: { name: string } | null;
  assignments: {
    id: string;
    employee: { id: string; firstName: string; lastName: string };
    startDate: string;
    endDate: string | null;
  }[];
  maintenances: {
    id: string;
    serviceDate: string;
    serviceType: string;
    costCents: number;
    nextServiceDate: string | null;
  }[];
};

export default function VehicleDetailPage() {
  const params = useParams<{ id: string }>();
  const [item, setItem] = useState<Vehicle | null>(null);
  const [loading, setLoading] = useState(true);
  const [canManage, setCanManage] = useState(false);
  const [people, setPeople] = useState<{ id: string; firstName: string; lastName: string }[]>([]);
  const [currency, setCurrency] = useState("EUR");
  const [mileage, setMileage] = useState("");

  async function load() {
    setLoading(true);
    const res = await workspaceFetch(`/api/vehicles/${params.id}`);
    const json = await res.json();
    if (json.ok) {
      setItem(json.data);
      setMileage(String(json.data.mileage));
    }
    setLoading(false);
  }

  useEffect(() => {
    workspaceFetch("/api/me")
      .then((r) => r.json())
      .then((j) => {
        if (!j.ok) return;
        setCurrency(j.data.currency);
        if (["SUPER_ADMIN", "ADMIN"].includes(j.data.role)) {
          setCanManage(true);
          workspaceFetch("/api/directory")
            .then((r) => r.json())
            .then((j) => j.ok && setPeople(j.data));
        }
      });
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  async function saveMileage(e: React.FormEvent) {
    e.preventDefault();
    await workspaceFetch(`/api/vehicles/${params.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mileage: Number(mileage) }),
    });
    void load();
  }

  if (loading) return <TableSkeleton />;
  if (!item) return <EmptyState title={sq.vehicles.empty} />;

  const badges = [
    { label: sq.vehicles.registration, status: item.compliance.registration, date: item.registrationExpiresAt },
    { label: sq.vehicles.insurance, status: item.compliance.insurance, date: item.insuranceExpiresAt },
    { label: sq.vehicles.inspection, status: item.compliance.inspection, date: item.inspectionExpiresAt },
    { label: "Taksa rrugore", status: item.compliance.roadTax, date: item.roadTaxExpiresAt },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title={`${item.vehicleNumber} · ${item.make} ${item.model}`}
        description={`${item.licensePlate} · ${item.year}`}
      />
      <div className="flex flex-wrap gap-2">
        <StatusBadge status={item.status} />
        {item.department ? <span className="text-sm text-slate-500">{item.department.name}</span> : null}
      </div>

      <section className="ek-panel">
        <h2>Drejtuesit</h2>
        {canManage && (
          <form
            className="ek-form sm:grid-cols-2"
            onSubmit={async (e) => {
              e.preventDefault();
              const employeeId = new FormData(e.currentTarget).get("employeeId");
              const res = await workspaceFetch("/api/vehicles/" + item.id, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ employeeId }),
              });
              if (res.ok) void load();
            }}
          >
            <label>
              Drejtuesi aktual
              <select name="employeeId" defaultValue={item.assignments.find((a) => !a.endDate)?.employee.id ?? ""}>
                <option value="">Pa drejtues</option>
                {people.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.firstName} {e.lastName}
                  </option>
                ))}
              </select>
            </label>
            <Button type="submit">Ruaj caktimin</Button>
          </form>
        )}
        {item.assignments.map((a) => (
          <div key={a.id} className="ek-line">
            <b>
              {a.employee.firstName} {a.employee.lastName}
            </b>
            <span>
              {formatDate(a.startDate)} — {a.endDate ? formatDate(a.endDate) : "Sot"}
            </span>
          </div>
        ))}
      </section>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {badges.map((b) => (
          <Card key={b.label}>
            <CardContent className="pt-5">
              <p className="text-xs text-slate-500">{b.label}</p>
              <div className="mt-2">
                {b.status ? <StatusBadge status={b.status} /> : <span className="text-sm">—</span>}
              </div>
              <p className="mt-2 text-xs text-slate-500">{b.date ? formatDate(b.date) : "—"}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {canManage ? (
        <Card>
          <CardContent className="pt-5">
            <form onSubmit={saveMileage} className="flex max-w-sm items-end gap-2">
              <div className="flex-1 space-y-1.5">
                <Label>{sq.vehicles.mileage}</Label>
                <Input type="number" value={mileage} onChange={(e) => setMileage(e.target.value)} />
              </div>
              <Button type="submit">{sq.common.save}</Button>
            </form>
          </CardContent>
        </Card>
      ) : (
        <p className="text-sm text-slate-600">
          {sq.vehicles.mileage}: {item.mileage}
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{sq.maintenance.title}</CardTitle>
        </CardHeader>
        <CardContent>
          {item.maintenances.length === 0 ? (
            <p className="text-sm text-slate-500">{sq.maintenance.empty}</p>
          ) : (
            <TableShell inset>
              <table>
                <thead>
                  <tr>
                    <th>{sq.common.date}</th>
                    <th>{sq.timeOff.type}</th>
                    <th>{sq.inventory.cost}</th>
                    <th>{sq.maintenance.due}</th>
                  </tr>
                </thead>
                <tbody>
                  {item.maintenances.map((m) => (
                    <tr key={m.id}>
                      <td>{formatDate(m.serviceDate)}</td>
                      <td>{m.serviceType}</td>
                      <td>{formatMoney(m.costCents, currency)}</td>
                      <td>{m.nextServiceDate ? formatDate(m.nextServiceDate) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableShell>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
