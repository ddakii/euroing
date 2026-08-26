"use client";

import { useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/utils";

function labelTable(root: HTMLElement) {
  const table = root.querySelector("table");
  if (!table) return;
  const headers = Array.from(table.querySelectorAll("thead th")).map((th) =>
    (th.textContent ?? "").replace(/\s+/g, " ").trim(),
  );
  table.querySelectorAll("tbody tr").forEach((tr) => {
    Array.from(tr.children).forEach((cell, i) => {
      if (!(cell instanceof HTMLElement)) return;
      const next = headers[i] ?? "";
      if (cell.dataset.label !== next) cell.dataset.label = next;
    });
  });
}

export function TableShell({
  className,
  children,
  inset = false,
}: {
  className?: string;
  children: React.ReactNode;
  inset?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    labelTable(root);
    const mo = new MutationObserver(() => labelTable(root));
    mo.observe(root, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, [children]);

  return (
    <div className={cn("table-shell", inset && "table-shell-inset", className)}>
      <div ref={ref} className="table-shell-scroll">
        {children}
      </div>
    </div>
  );
}

export function StockBar({ value, max }: { value: number; max: number }) {
  const pct = max <= 0 ? 0 : Math.min(100, Math.round((value / max) * 100));
  const low = value <= max;
  return (
    <div className="min-w-[88px]">
      <div className="h-1.5 overflow-hidden rounded-full bg-[var(--soft)]">
        <div
          className={cn("h-full rounded-full", low ? "bg-[var(--warning)]" : "bg-[var(--ink)]")}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="mt-1 text-[11px] text-[var(--muted)]">{pct}%</p>
    </div>
  );
}
