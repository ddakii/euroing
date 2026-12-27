"use client";
import { workspaceFetch } from "@/lib/workspace-fetch";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/loading-skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { sq } from "@/lib/i18n/sq";

type Company = {
  dailyMinutes: number;
  overtimeRateCents: number;
  name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  timezone: string;
  currency: string;
  dateFormat: string;
  vacationAllowanceDays: number;
  vehicleWarningDays: number[];
  inventoryAlertEnabled: boolean;
};

type Section =
  "company" | "profile" | "users" | "roles" | "notifications" | "vehicles" | "vacation" | "inventory" | "security";

export default function SettingsPage() {
  const [form, setForm] = useState<Company | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [section, setSection] = useState<Section>("company");

  useEffect(() => {
    workspaceFetch("/api/me")
      .then((r) => r.json())
      .then((j) => setCanManage(j.ok && ["SUPER_ADMIN", "ADMIN"].includes(j.data.role)));
    workspaceFetch("/api/settings")
      .then((r) => r.json())
      .then((j) => {
        if (j.ok) setForm(j.data);
      });
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setBusy(true);
    const res = await workspaceFetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        vehicleWarningDays: form.vehicleWarningDays,
      }),
    });
    const json = await res.json();
    setBusy(false);
    if (json.ok) {
      setForm(json.data);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    }
  }

  if (!form) return <TableSkeleton />;

  const nav: { id: Section; label: string }[] = [
    { id: "company", label: sq.settings.company },
    { id: "profile", label: sq.settings.profile },
    { id: "users", label: sq.settings.users },
    { id: "roles", label: sq.settings.roles },
    { id: "notifications", label: sq.settings.notifications },
    { id: "vehicles", label: sq.settings.vehicleRules },
    { id: "vacation", label: sq.settings.vacationRules },
    { id: "inventory", label: sq.settings.inventory },
    { id: "security", label: sq.settings.security },
  ];

  return (
    <div>
      <PageHeader title={sq.settings.title} />
      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <nav className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-2 shadow-[var(--shadow)]">
          {nav
            .filter((item) => item.id !== "users" || canManage)
            .map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={cn(
                  "mb-0.5 block w-full rounded-[10px] px-3 py-2 text-left text-sm",
                  section === item.id ? "bg-[var(--ink)] text-white" : "text-[var(--muted)] hover:bg-[var(--hover)]",
                )}
              >
                {item.label}
              </button>
            ))}
        </nav>
        <Card>
          <CardContent className="pt-5">
            {section === "profile" ? (
              <div className="space-y-3">
                <p className="text-sm text-[var(--muted)]">{sq.nav.myProfile}</p>
                <Button asChild>
                  <Link href="/profile">{sq.nav.profile}</Link>
                </Button>
              </div>
            ) : null}
            {section === "users" ? (
              <div className="space-y-3">
                <p className="text-sm text-[var(--muted)]">{sq.nav.users}</p>
                <Button asChild>
                  <Link href="/users">{sq.nav.users}</Link>
                </Button>
              </div>
            ) : null}
            {section === "roles" ? (
              <div className="space-y-2 text-sm text-[var(--muted)]">
                <p>
                  <b>{sq.roles.SUPER_ADMIN}</b> · Administrimi, auditimi dhe largimi i punonjësve
                </p>
                <p>
                  <b>{sq.roles.ADMIN}</b> · Punonjësit, pagat, lokacionet dhe cilësimet
                </p>
                <p>
                  <b>{sq.roles.MANAGER}</b> · Ekipi i drejtpërdrejtë, planifikimi dhe miratimet
                </p>
                <p>
                  <b>{sq.roles.EMPLOYEE}</b> · Të dhënat personale, detyrat dhe kërkesat
                </p>
              </div>
            ) : null}
            {section !== "profile" && section !== "users" && section !== "roles" ? (
              <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
                {section === "company" ? (
                  <>
                    <Field label="Minuta për ditë pa turn">
                      <Input
                        type="number"
                        min="1"
                        max="1440"
                        disabled={!canManage}
                        value={form.dailyMinutes}
                        onChange={(e) => setForm({ ...form, dailyMinutes: Number(e.target.value) })}
                      />
                    </Field>
                    <Field label={"Orë shtesë · " + form.currency + "/orë"}>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        disabled={!canManage}
                        value={form.overtimeRateCents / 100}
                        onChange={(e) =>
                          setForm({ ...form, overtimeRateCents: Math.round(Number(e.target.value) * 100) })
                        }
                      />
                    </Field>
                    <Field label={sq.settings.company}>
                      <Input
                        disabled={!canManage}
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                      />
                    </Field>
                    <Field label={sq.common.email}>
                      <Input
                        disabled={!canManage}
                        value={form.email ?? ""}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                      />
                    </Field>
                    <Field label={sq.common.phone}>
                      <Input
                        disabled={!canManage}
                        value={form.phone ?? ""}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      />
                    </Field>
                    <Field label="Adresa" className="sm:col-span-2">
                      <Input
                        disabled={!canManage}
                        value={form.address ?? ""}
                        onChange={(e) => setForm({ ...form, address: e.target.value })}
                      />
                    </Field>
                  </>
                ) : null}
                {section === "security" ? (
                  <>
                    <Field label={sq.settings.timezone}>
                      <Input
                        disabled={!canManage}
                        value={form.timezone}
                        onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                      />
                    </Field>
                    <Field label={sq.settings.currency}>
                      <Input
                        disabled={!canManage}
                        value={form.currency}
                        onChange={(e) => setForm({ ...form, currency: e.target.value })}
                      />
                    </Field>
                    <Field label={sq.settings.dateFormat}>
                      <Input
                        disabled={!canManage}
                        value={form.dateFormat}
                        onChange={(e) => setForm({ ...form, dateFormat: e.target.value })}
                      />
                    </Field>
                  </>
                ) : null}
                {section === "vacation" ? (
                  <Field label={sq.settings.vacationRules}>
                    <Input
                      type="number"
                      disabled={!canManage}
                      value={form.vacationAllowanceDays}
                      onChange={(e) => setForm({ ...form, vacationAllowanceDays: Number(e.target.value) })}
                    />
                  </Field>
                ) : null}
                {section === "vehicles" ? (
                  <Field label={sq.settings.vehicleReminders} className="sm:col-span-2">
                    <Input
                      disabled={!canManage}
                      value={form.vehicleWarningDays.join(",")}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          vehicleWarningDays: e.target.value
                            .split(",")
                            .map((n) => Number(n.trim()))
                            .filter((n) => Number.isFinite(n)),
                        })
                      }
                    />
                  </Field>
                ) : null}
                {section === "notifications" || section === "inventory" ? (
                  <div>
                    <Link className="ek-link" href="/notifications">
                      Preferencat personale →
                    </Link>
                    <label className="mt-4 flex items-center gap-2 text-sm text-[var(--text)] sm:col-span-2">
                      <input
                        type="checkbox"
                        disabled={!canManage}
                        checked={form.inventoryAlertEnabled}
                        onChange={(e) => setForm({ ...form, inventoryAlertEnabled: e.target.checked })}
                      />
                      Njoftime për stok të ulët
                    </label>
                  </div>
                ) : null}
                {canManage ? (
                  <div className="sm:col-span-2">
                    <Button type="submit" disabled={busy}>
                      {busy ? sq.common.loading : saved ? sq.settings.saved : sq.common.save}
                    </Button>
                  </div>
                ) : null}
              </form>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Field({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label>{label}</Label>
      {children}
    </div>
  );
}
