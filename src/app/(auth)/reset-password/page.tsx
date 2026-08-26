"use client";

import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sq } from "@/lib/i18n/sq";

function ResetForm() {
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password, confirmPassword }),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error.message);
        return;
      }
      setDone(true);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-7 shadow-[var(--shadow)]">
        <p className="text-sm text-[var(--text)]">{sq.auth.resetDone}</p>
        <a href="/login" className="mt-4 inline-block text-sm font-medium text-[var(--primary)] hover:underline">
          {sq.auth.backToLogin}
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-7 shadow-[var(--shadow)] sm:p-8">
      <h1 className="mb-5 text-[28px] font-semibold tracking-[-0.03em] text-[var(--ink)]">{sq.auth.resetTitle}</h1>
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="password">{sq.auth.newPassword}</Label>
          <Input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="h-11" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirm">{sq.auth.confirmPassword}</Label>
          <Input
            id="confirm"
            type="password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="h-11"
          />
        </div>
        {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
        <Button type="submit" className="h-11 w-full" disabled={busy}>
          {busy ? sq.common.loading : sq.auth.savePassword}
        </Button>
      </div>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}
