"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sq } from "@/lib/i18n/sq";

export default function ForgotPasswordPage() {
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ company, email }),
      });
      setDone(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-7 shadow-[var(--shadow)] sm:p-8"
    >
      <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-[var(--ink)]">{sq.auth.resetTitle}</h1>
      <p className="mt-2 text-sm text-[var(--muted)]">{sq.auth.resetHint}</p>
      {done ? (
        <p className="mt-6 text-sm text-[var(--text)]">{sq.auth.resetHint}</p>
      ) : (
        <div className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <details className="mb-4 text-xs">
              <summary>Një email në disa kompani?</summary>
              <Label htmlFor="company">Kodi i kompanisë</Label>
              <Input id="company" value={company} onChange={(e) => setCompany(e.target.value)} />
            </details>
            <Label htmlFor="email">{sq.auth.email}</Label>
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-11"
            />
          </div>
          <Button type="submit" className="h-11 w-full" disabled={busy}>
            {busy ? sq.common.loading : sq.auth.sendLink}
          </Button>
        </div>
      )}
      <a href="/login" className="mt-5 inline-block text-sm font-medium text-[var(--primary)] hover:underline">
        {sq.auth.backToLogin}
      </a>
    </form>
  );
}
