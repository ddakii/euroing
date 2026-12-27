"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sq } from "@/lib/i18n/sq";

export default function NewVehiclePage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const form = new FormData(e.currentTarget);
    const res = await fetch("/api/vehicles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vehicleNumber: form.get("vehicleNumber"),
        make: form.get("make"),
        model: form.get("model"),
        year: Number(form.get("year")),
        licensePlate: form.get("licensePlate"),
        vin: form.get("vin"),
        mileage: Number(form.get("mileage") || 0),
        registrationExpiresAt: form.get("registrationExpiresAt") || undefined,
        insuranceExpiresAt: form.get("insuranceExpiresAt") || undefined,
        inspectionExpiresAt: form.get("inspectionExpiresAt") || undefined,
      }),
    });
    const json = await res.json();
    setBusy(false);
    if (!json.ok) setError(json.error.message);
    else router.push(`/vehicles/${json.data.id}`);
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={sq.vehicles.add} />
      <form onSubmit={onSubmit} className="ek-panel grid gap-4 sm:grid-cols-2">
        <h2 className="ek-section">Identifikimi dhe të dhënat teknike</h2>
        <Field name="vehicleNumber" label="ID e automjetit" required />
        <Field name="licensePlate" label={sq.vehicles.plate} required />
        <Field name="make" label="Prodhuesi" required />
        <Field name="model" label="Modeli" required />
        <Field name="year" label="Viti" type="number" required />
        <Field name="mileage" label={sq.vehicles.mileage} type="number" />
        <Field name="vin" label="VIN" />
        <h2 className="ek-section">Afatet e dokumenteve</h2>
        <Field name="registrationExpiresAt" label={sq.vehicles.registration} type="date" />
        <Field name="insuranceExpiresAt" label={sq.vehicles.insurance} type="date" />
        <Field name="inspectionExpiresAt" label={sq.vehicles.inspection} type="date" />
        {error ? <p className="text-sm text-red-700 sm:col-span-2">{error}</p> : null}
        <div className="sm:col-span-2">
          <Button type="submit" disabled={busy}>
            {busy ? sq.common.loading : sq.common.save}
          </Button>
        </div>
      </form>
    </div>
  );
}

function Field({
  name,
  label,
  type = "text",
  required,
}: {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} type={type} required={required} />
    </div>
  );
}
