"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { TableSkeleton } from "@/components/shared/loading-skeleton";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { TableShell } from "@/components/ui/table-shell";
import { formatDate } from "@/lib/timezone";
import { sq } from "@/lib/i18n/sq";

type Row = {
  id: string;
  type: string;
  startDate: string;
  endDate: string;
  days: number;
  reason: string | null;
  status: string;
  employee: { id: string; firstName: string; lastName: string };
};

type Balance = { type: string; allowance: number; used: number };

const selectClass = "h-10 w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-sm";

export default function TimeOffPage() {
  const [items, setItems] = useState<Row[]>([]);
  const [balances, setBalances] = useState<Balance[]>([]);
  const [loading, setLoading] = useState(true);
  const [canApprove, setCanApprove] = useState(false);
  const [form, setForm] = useState({ type: "VACATION", startDate: "", endDate: "", reason: "" });

  async function load() {
    setLoading(true);
    const res = await fetch("/api/time-off");
    const json = await res.json();
    if (json.ok) {
      setItems(json.data.items);
      setBalances(json.data.balances ?? []);
    }
    setLoading(false);
  }

  useEffect(() => {
    fetch("/api/me")
      .then((r) => r.json())
      .then((j) => setCanApprove(j.ok && ["SUPER_ADMIN", "ADMIN", "MANAGER"].includes(j.data.role)));
    void load();
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/time-off", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    if (json.ok) {
      setForm({ type: "VACATION", startDate: "", endDate: "", reason: "" });
      void load();
    }
  }

  async function review(id: string, status: "APPROVED" | "REJECTED") {
    await fetch("/api/time-off", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    void load();
  }

  return (
    <div>
      <PageHeader title={sq.timeOff.title} />

      {balances.length > 0 ? (
        <div className="mb-6 grid gap-3 sm:grid-cols-3">
          {balances.map((b) => (
            <Card key={b.type}>
              <CardContent className="pt-5">
                <p className="text-[12px] uppercase tracking-[0.06em] text-[var(--muted)]">{sq.timeOff[b.type as keyof typeof sq.timeOff] ?? b.type}</p>
                <p className="mt-2 text-[28px] font-semibold tracking-[-0.03em] text-[var(--ink)]">{b.allowance - b.used}</p>
                <p className="mt-1 text-[13px] text-[var(--muted)]">
                  {b.allowance} {sq.common.allocated} · {b.used} {sq.dashboard.used}
                </p>
                <div className="mt-3">
                  <Progress value={b.used} max={b.allowance || 1} />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}

      <Card className="mb-6">
        <CardContent className="pt-5">
          <form onSubmit={create} className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{sq.timeOff.type}</Label>
              <select className={selectClass} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option value="VACATION">{sq.timeOff.VACATION}</option>
                <option value="PERSONAL">{sq.timeOff.PERSONAL}</option>
                <option value="SICK">{sq.timeOff.SICK}</option>
                <option value="UNPAID">{sq.timeOff.UNPAID}</option>
                <option value="OTHER">{sq.timeOff.OTHER}</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>{sq.timeOff.reason}</Label>
              <Input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{sq.timeOff.start}</Label>
              <Input type="date" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{sq.timeOff.end}</Label>
              <Input type="date" required value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
            </div>
            <div>
              <Button type="submit">{sq.timeOff.request}</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {loading ? (
        <TableSkeleton />
      ) : items.length === 0 ? (
        <EmptyState title={sq.timeOff.empty} />
      ) : (
        <TableShell>
          <table>
            <thead>
              <tr>
                <th>{sq.common.name}</th>
                <th>{sq.timeOff.type}</th>
                <th>{sq.timeOff.start}</th>
                <th>{sq.timeOff.end}</th>
                <th>{sq.timeOff.days}</th>
                <th>{sq.common.status}</th>
                {canApprove ? <th>{sq.common.actions}</th> : null}
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <tr key={r.id}>
                  <td>
                    {r.employee.firstName} {r.employee.lastName}
                  </td>
                  <td>{sq.timeOff[r.type as keyof typeof sq.timeOff] ?? r.type}</td>
                  <td>{formatDate(r.startDate)}</td>
                  <td>{formatDate(r.endDate)}</td>
                  <td>{r.days}</td>
                  <td>
                    <StatusBadge status={r.status} />
                  </td>
                  {canApprove ? (
                    <td>
                      {r.status === "PENDING" ? (
                        <div className="flex gap-2">
                          <ConfirmDialog
                            title={sq.status.APPROVED}
                            description={`${r.employee.firstName} ${r.employee.lastName} · ${r.days} ${sq.common.days}`}
                            onConfirm={() => review(r.id, "APPROVED")}
                          >
                            {(open) => (
                              <button onClick={open} className="text-brand hover:underline">
                                {sq.status.APPROVED}
                              </button>
                            )}
                          </ConfirmDialog>
                          <ConfirmDialog
                            title={sq.status.REJECTED}
                            description={`${r.employee.firstName} ${r.employee.lastName}`}
                            danger
                            onConfirm={() => review(r.id, "REJECTED")}
                          >
                            {(open) => (
                              <button onClick={open} className="text-red-700 hover:underline">
                                {sq.status.REJECTED}
                              </button>
                            )}
                          </ConfirmDialog>
                        </div>
                      ) : null}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </TableShell>
      )}
    </div>
  );
}
