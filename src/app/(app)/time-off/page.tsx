"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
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
  overlap: boolean;
  teamOverlap: boolean;
  canReview: boolean;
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

const selectClass =
  "h-10 w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-sm";

export default function TimeOffPage() {
  const [items, setItems] = useState<Row[]>([]);
  const [balances, setBalances] = useState<Balance[]>([]);
  const [loading, setLoading] = useState(true);
  const [canApprove, setCanApprove] = useState(false);
  const [form, setForm] = useState({ type: "VACATION", startDate: "", endDate: "", reason: "" });

  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  async function load(next = 1) {
    setLoading(true);
    const res = await fetch("/api/time-off?page=" + next);
    const json = await res.json();
    if (!json.ok) {
      toast.error(json.error.message);
      setLoading(false);
      return;
    }
    if (json.ok) {
      setPage(next);
      setTotal(json.data.total);
      setItems(json.data.items);
      setBalances(json.data.balances ?? []);
    }
    setLoading(false);
  }

  useEffect(() => {
    fetch("/api/me")
      .then((r) => r.json())
      .then((j) => setCanApprove(j.ok && ["SUPER_ADMIN", "ADMIN", "MANAGER"].includes(j.data.role)));
    const timer = setTimeout(() => {
      void load(1);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/time-off", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    if (!json.ok) {
      toast.error(json.error.message);
      setLoading(false);
      return;
    }
    if (json.ok) {
      setForm({ type: "VACATION", startDate: "", endDate: "", reason: "" });
      void load(1);
    }
  }

  async function review(id: string, status: "APPROVED" | "REJECTED") {
    const reviewResult = await fetch("/api/time-off", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (!reviewResult.ok) toast.error((await reviewResult.json()).error.message);
    void load(page);
  }

  return (
    <div>
      <PageHeader
        actions={
          <a href="/schedule" className="ek-link">
            Kalendari i ekipit →
          </a>
        }
        title={sq.timeOff.title}
      />

      {balances.length > 0 ? (
        <div className="mb-6 grid gap-3 sm:grid-cols-3">
          {balances.map((b) => (
            <Card key={b.type}>
              <CardContent className="pt-5">
                <p className="text-[12px] uppercase tracking-[0.06em] text-[var(--muted)]">
                  {sq.timeOff[b.type as keyof typeof sq.timeOff] ?? b.type}
                </p>
                <p className="mt-2 text-[28px] font-semibold tracking-[-0.03em] text-[var(--ink)]">
                  {b.allowance - b.used}
                </p>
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
              <select
                className={selectClass}
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
              >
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
              <Input
                type="date"
                required
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{sq.timeOff.end}</Label>
              <Input
                type="date"
                required
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              />
            </div>
            <div>
              <Button type="submit">{sq.timeOff.request}</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {total > 20 && (
        <div className="ek-row my-4">
          <Button disabled={page <= 1} onClick={() => load(page - 1)}>
            Mbrapa
          </Button>
          {page} / {Math.ceil(total / 20)}
          <Button disabled={page * 20 >= total} onClick={() => load(page + 1)}>
            Tjetër
          </Button>
        </div>
      )}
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
                    {r.teamOverlap && (
                      <p className="text-xs text-amber-800">Një koleg i departamentit ka leje në këtë periudhë.</p>
                    )}
                    {r.overlap && <p className="text-xs text-amber-800">Mbivendosje me turnin</p>}
                  </td>
                  {canApprove ? (
                    <td>
                      {r.status === "PENDING" && r.canReview ? (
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
