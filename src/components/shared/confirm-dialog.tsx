"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { sq } from "@/lib/i18n/sq";

export function ConfirmDialog({
  title,
  description,
  confirmLabel = sq.common.confirm,
  danger = false,
  onConfirm,
  children,
}: {
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => Promise<void> | void;
  children: (open: () => void) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    try {
      await onConfirm();
      setOpen(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {children(() => setOpen(true))}
      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--ink)]/40 p-4">
          <div className="w-full max-w-md rounded-[16px] border border-[var(--border)] bg-[var(--surface-elevated)] p-6 shadow-[var(--shadow-hover)]">
            <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--ink)]">{title}</h2>
            <p className="mt-2 text-sm text-[var(--muted)]">{description}</p>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setOpen(false)} disabled={busy}>
                {sq.common.cancel}
              </Button>
              <Button variant={danger ? "danger" : "default"} onClick={confirm} disabled={busy}>
                {busy ? sq.common.loading : confirmLabel}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
