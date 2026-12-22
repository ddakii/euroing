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
        body: JSON.stringify({ email, password, remember }),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error.message);
        return;
      }
      router.push(params.get("next") || "/");
      router.refresh();
    } catch {
      setError(sq.common.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} aria-labelledby="staff-login-title" className="mt-5 border-t border-[#d2e0e3] pt-5">
      <h2 id="staff-login-title" className="text-base font-bold text-[#0f3d47]">Hyrja për stafin</h2>
      <div className="mt-3 space-y-3">
        <div className="space-y-2">
          <Label htmlFor="email">{sq.auth.email}</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-11 rounded-[9px] border-[#bacfd3]"
            placeholder="emri@kompania.com"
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
              className="h-11 rounded-[9px] border-[#bacfd3] pr-12"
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
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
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
        {error ? <p role="alert" className="text-sm text-[var(--danger)]">{error}</p> : null}
        <Button type="submit" className="h-11 w-full rounded-[9px] bg-[#146775] font-bold text-white hover:bg-[#0f5562]" disabled={busy}>
          {busy ? sq.common.loading : sq.auth.signIn}
        </Button>
      </div>
    </form>
  );
}
