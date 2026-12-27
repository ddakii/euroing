"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sq } from "@/lib/i18n/sq";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ company, email, password, remember }),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error.message);
        return;
      }
      const next = params.get("next") ?? "/";
      router.push(/^\/(?![\\/])/.test(next) ? next : "/");
      router.refresh();
    } catch {
      setError(sq.common.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-7 shadow-[var(--shadow)] sm:p-8"
    >
      <h1 className="text-[30px] font-semibold tracking-[-0.03em] text-[var(--ink)]">{sq.auth.welcomeBack}</h1>
      <p className="mt-2 text-sm text-[var(--muted)]">{sq.auth.workspace}</p>
      <div className="mt-7 space-y-5">
        <div className="space-y-2">
          <details className="mb-4 text-xs">
            <summary>Kodi i kompanisë (opsional)</summary>
            <Label htmlFor="company" className="sr-only">Kodi i kompanisë</Label>
            <Input id="company" className="mt-2" value={company} onChange={(e) => setCompany(e.target.value)} />
          </details>
          <Label htmlFor="email">{sq.auth.email}</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-11"
            placeholder="emri@kompania.al"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">{sq.auth.password}</Label>
          <div className="relative">
            <Input
              id="password"
              type={show ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-11 pr-12"
            />
            <button
              type="button"
              className="absolute inset-y-0 right-0 px-4 text-[var(--muted)]"
              onClick={() => setShow((v) => !v)}
              aria-label={show ? sq.auth.hidePassword : sq.auth.showPassword}
            >
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
        <div className="flex items-center justify-between text-sm">
          <label className="flex items-center gap-2 text-[var(--muted)]">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="h-4 w-4 accent-[var(--primary)]"
            />
            {sq.auth.remember}
          </label>
          <a href="/forgot-password" className="font-medium text-[var(--primary)] hover:underline">
            {sq.auth.forgot}
          </a>
        </div>
        {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
        <Button type="submit" className="h-11 w-full" disabled={busy}>
          {busy ? sq.common.loading : sq.auth.signIn}
        </Button>
      </div>
    </form>
  );
}
