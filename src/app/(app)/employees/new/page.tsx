"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { sq } from "@/lib/i18n/sq";

type Dept = { id: string; name: string };
type Emp = { id: string; firstName: string; lastName: string };

const selectClass =
  "h-10 w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-sm";

export default function NewEmployeePage() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [departments, setDepartments] = useState<Dept[]>([]);
  const [managers, setManagers] = useState<Emp[]>([]);
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    position: "",
    departmentId: "",
    managerId: "",
    hireDate: "",
    dateOfBirth: "",
    address: "",
    emergencyContactName: "",
    emergencyContactPhone: "",
    role: "EMPLOYEE",
    password: "",
  });

  useEffect(() => {
    fetch("/api/departments")
      .then((r) => r.json())
      .then((j) => {
        if (j.ok) setDepartments(j.data);
      });
    fetch("/api/directory")
      .then((r) => r.json())
      .then((j) => {
        if (j.ok) setManagers(j.data);
      });
  }, []);

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error.message);
        return;
      }
      router.push(`/employees/${json.data.id}`);
    } catch {
      setError(sq.common.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title={sq.employees.add} />
      <Card>
        <CardContent className="pt-5">
          <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
            <h2 className="ek-section">Të dhënat personale</h2>
            <div className="space-y-1.5">
              <Label>{sq.common.name}</Label>
              <Input required value={form.firstName} onChange={(e) => set("firstName", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Mbiemri</Label>
              <Input required value={form.lastName} onChange={(e) => set("lastName", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>{sq.common.email}</Label>
              <Input type="email" required value={form.email} onChange={(e) => set("email", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>{sq.common.phone}</Label>
              <Input value={form.phone} onChange={(e) => set("phone", e.target.value)} />
            </div>
            <h2 className="ek-section">Punësimi</h2>
            <div className="space-y-1.5">
              <Label>{sq.common.position}</Label>
              <Input required value={form.position} onChange={(e) => set("position", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>{sq.common.department}</Label>
              <select
                className={selectClass}
                value={form.departmentId}
                onChange={(e) => set("departmentId", e.target.value)}
              >
                <option value="">{sq.common.optional}</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>{sq.common.manager}</Label>
              <select className={selectClass} value={form.managerId} onChange={(e) => set("managerId", e.target.value)}>
                <option value="">{sq.common.optional}</option>
                {managers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.firstName} {m.lastName}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>{sq.employees.hireDate}</Label>
              <Input type="date" required value={form.hireDate} onChange={(e) => set("hireDate", e.target.value)} />
            </div>
            <h2 className="ek-section">Kontakti dhe emergjenca</h2>
            <div className="space-y-1.5">
              <Label>Data e lindjes</Label>
              <Input type="date" value={form.dateOfBirth} onChange={(e) => set("dateOfBirth", e.target.value)} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Adresa</Label>
              <Input value={form.address} onChange={(e) => set("address", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>{sq.employees.emergency}</Label>
              <Input value={form.emergencyContactName} onChange={(e) => set("emergencyContactName", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Telefoni i emergjencës</Label>
              <Input
                value={form.emergencyContactPhone}
                onChange={(e) => set("emergencyContactPhone", e.target.value)}
              />
            </div>
            <h2 className="ek-section">Qasja në llogari</h2>
            <div className="space-y-1.5">
              <Label>Roli</Label>
              <select className={selectClass} value={form.role} onChange={(e) => set("role", e.target.value)}>
                <option value="EMPLOYEE">{sq.roles.EMPLOYEE}</option>
                <option value="MANAGER">{sq.roles.MANAGER}</option>
                <option value="ADMIN">{sq.roles.ADMIN}</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>{sq.auth.password}</Label>
              <Input
                type="password"
                required
                minLength={8}
                value={form.password}
                onChange={(e) => set("password", e.target.value)}
              />
            </div>
            {error ? <p className="sm:col-span-2 text-sm text-[var(--danger)]">{error}</p> : null}
            <div className="sm:col-span-2 flex gap-2">
              <Button type="submit" disabled={busy}>
                {busy ? sq.common.loading : sq.common.save}
              </Button>
              <Button type="button" variant="outline" onClick={() => router.push("/employees")}>
                {sq.common.cancel}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
