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
import { KpiCard } from "@/components/ui/kpi-card";
import { TableShell } from "@/components/ui/table-shell";
import { formatMoney, parseMoneyToCents } from "@/lib/money";
import { formatDate } from "@/lib/timezone";
import { CircleDollarSign, Clock3, Wallet } from "lucide-react";
import { sq } from "@/lib/i18n/sq";

type Payment = {
  id: string;
  payPeriod: string;
  paymentDate: string;
  grossCents: number;
  deductionCents: number;
  netCents: number;
  status: string;
  reference: string | null;
  employee: { id: string; firstName: string; lastName: string; employeeNumber: string };
};

type Emp = { id: string; firstName: string; lastName: string };

const selectClass = "h-10 w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-sm";

export default function PaymentsPage() {
  const [items, setItems] = useState<Payment[]>([]);
  const [statsItems, setStatsItems] = useState<Payment[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [canManage, setCanManage] = useState(false);
  const [isEmployee, setIsEmployee] = useState(false);
  const [employees, setEmployees] = useState<Emp[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    employeeId: "",
    payPeriod: "",
    paymentDate: "",
    gross: "",
    deduction: "0",
    reference: "",
    notes: "",
  });

  async function load(next = page) {
    setLoading(true);
    const res = await fetch(`/api/payments?page=${next}`);
    const json = await res.json();
    if (json.ok) {
      setItems(json.data.items);
      setTotal(json.data.total);
    }
    const statsRes = await fetch("/api/payments?take=100");
    const statsJson = await statsRes.json();
    if (statsJson.ok) setStatsItems(statsJson.data.items);
    setLoading(false);
  }

  useEffect(() => {
    fetch("/api/me")
      .then((r) => r.json())
      .then((j) => {
        const manage = j.ok && ["SUPER_ADMIN", "ADMIN"].includes(j.data.role);
        setCanManage(manage);
        setIsEmployee(j.ok && j.data.role === "EMPLOYEE");
        if (manage) {
          fetch("/api/employees?take=100")
            .then((r) => r.json())
            .then((e) => {
              if (e.ok) setEmployees(e.data.items);
            });
        }
      });
    void load(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        employeeId: form.employeeId,
        payPeriod: form.payPeriod,
        paymentDate: form.paymentDate,
        grossCents: parseMoneyToCents(form.gross),
        deductionCents: parseMoneyToCents(form.deduction),
        reference: form.reference,
        notes: form.notes,
      }),
    });
    const json = await res.json();
    if (json.ok) {
      setShowForm(false);
      void load(1);
      setPage(1);
    }
  }

  return (
    <div>
      <PageHeader
        title={sq.payments.title}
        description={`${total} ${sq.nav.payments.toLowerCase()}`}
        actions={
          canManage ? (
            <Button onClick={() => setShowForm((v) => !v)}>{sq.payments.add}</Button>
          ) : null
        }
      />

      {(() => {
        const now = new Date();
        const month = now.getMonth();
        const year = now.getFullYear();
        const prev = new Date(year, month - 1, 1);
        const paid = statsItems.filter((p) => p.status === "PAID");
        const pending = statsItems.filter((p) => p.status !== "PAID");
        const thisMonth = paid.filter((p) => {
          const d = new Date(p.paymentDate);
          return d.getMonth() === month && d.getFullYear() === year;
        });
        const lastMonth = paid.filter((p) => {
          const d = new Date(p.paymentDate);
          return d.getMonth() === prev.getMonth() && d.getFullYear() === prev.getFullYear();
        });
        const sum = (rows: Payment[]) => rows.reduce((s, p) => s + p.netCents, 0);
        return (
          <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard icon={Wallet} label={sq.payments.totalPaid} value={formatMoney(sum(paid))} />
            <KpiCard icon={CircleDollarSign} label={sq.payments.currentMonth} value={formatMoney(sum(thisMonth))} />
            <KpiCard icon={Clock3} label={sq.payments.pendingAmount} value={formatMoney(sum(pending))} tone={pending.length ? "warning" : "default"} />
            <KpiCard icon={Wallet} label={sq.common.lastMonth} value={formatMoney(sum(lastMonth))} />
          </div>
        );
      })()}

      {showForm ? (
        <Card className="mb-6">
          <CardContent className="pt-5">
            <form onSubmit={create} className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>{sq.nav.employees}</Label>
                <select
                  required
                  className={`${selectClass} w-full`}
                  value={form.employeeId}
                  onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                >
                  <option value="">{sq.common.search}</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.firstName} {e.lastName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>{sq.payments.period}</Label>
                <Input required value={form.payPeriod} onChange={(e) => setForm({ ...form, payPeriod: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>{sq.common.date}</Label>
                <Input type="date" required value={form.paymentDate} onChange={(e) => setForm({ ...form, paymentDate: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>{sq.payments.gross}</Label>
                <Input required value={form.gross} onChange={(e) => setForm({ ...form, gross: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>{sq.payments.deductions}</Label>
                <Input value={form.deduction} onChange={(e) => setForm({ ...form, deduction: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>{sq.payments.reference}</Label>
                <Input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
              </div>
              <div className="sm:col-span-3">
                <Button type="submit">{sq.common.save}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {loading ? (
        <TableSkeleton />
      ) : items.length === 0 ? (
        <EmptyState title={sq.payments.empty} />
      ) : (
        <>
          <TableShell>
            <table>
              <thead>
                <tr>
                  {isEmployee ? null : <th>{sq.common.name}</th>}
                  <th>{sq.payments.period}</th>
                  <th>{sq.common.date}</th>
                  <th>{sq.payments.gross}</th>
                  <th>{sq.payments.deductions}</th>
                  <th>{sq.payments.net}</th>
                  <th>{sq.common.status}</th>
                  {canManage ? <th>{sq.common.actions}</th> : null}
                </tr>
              </thead>
              <tbody>
                {items.map((p) => (
                  <tr key={p.id}>
                    {isEmployee ? null : (
                      <td>
                        {p.employee.firstName} {p.employee.lastName}
                      </td>
                    )}
                    <td>{p.payPeriod}</td>
                    <td>{formatDate(p.paymentDate)}</td>
                    <td>{formatMoney(p.grossCents)}</td>
                    <td>{formatMoney(p.deductionCents)}</td>
                    <td className="font-semibold">{formatMoney(p.netCents)}</td>
                    <td>
                      <StatusBadge status={p.status} />
                    </td>
                    {canManage ? (
                      <td>
                        {p.status !== "PAID" ? (
                          <ConfirmDialog
                            title={sq.payments.markPaid}
                            description={`${p.employee.firstName} ${p.employee.lastName} · ${p.payPeriod}`}
                            onConfirm={async () => {
                              await fetch(`/api/payments/${p.id}`, {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ status: "PAID" }),
                              });
                              void load(page);
                            }}
                          >
                            {(open) => (
                              <button onClick={open} className="text-brand hover:underline">
                                {sq.payments.markPaid}
                              </button>
                            )}
                          </ConfirmDialog>
                        ) : null}
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </TableShell>
          <Pager page={page} total={total} onPage={(n) => { setPage(n); void load(n); }} />
        </>
      )}
    </div>
  );
}

function Pager({ page, total, onPage }: { page: number; total: number; onPage: (n: number) => void }) {
  return (
    <div className="mt-4 flex justify-end gap-2">
      <Button variant="outline" size="sm" disabled={page === 1} onClick={() => onPage(page - 1)}>
        Para
      </Button>
      <Button variant="outline" size="sm" disabled={page * 20 >= total} onClick={() => onPage(page + 1)}>
        Tjetra
      </Button>
    </div>
  );
}
