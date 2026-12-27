"use client";

import { useEffect, useState } from "react";
import { payroll } from "@/lib/work";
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

const selectClass =
  "h-10 w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-sm";

export default function PaymentsPage() {
  const [items, setItems] = useState<Payment[]>([]);
  const [summary, setSummary] = useState({ paid: 0, current: 0, pending: 0, last: 0 });
  const [currency, setCurrency] = useState("EUR");
  const money = (c: number) => formatMoney(c, currency);
  const [total, setTotal] = useState(0);
  const [month, setMonth] = useState("");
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
    bonus: "0",
    minutes: "0",
    rate: "0",
    deduction: "0",
    reference: "",
    notes: "",
  });

  async function load(next = page) {
    setLoading(true);
    const res = await fetch(`/api/payments?page=${next}&summary=1`);
    const json = await res.json();
    if (json.ok) {
      setItems(json.data.items);
      setTotal(json.data.total);
      setSummary(json.data.summary);
    }
    setLoading(false);
  }

  useEffect(() => {
    fetch("/api/me")
      .then((r) => r.json())
      .then((j) => {
        const manage = j.ok && ["SUPER_ADMIN", "ADMIN"].includes(j.data.role);
        if (j.ok) setCurrency(j.data.currency);
        setCanManage(manage);
        setIsEmployee(j.ok && j.data.role === "EMPLOYEE");
        if (manage) {
          fetch("/api/settings")
            .then((r) => r.json())
            .then((j) => {
              if (j.ok) setForm((f) => ({ ...f, rate: String(j.data.overtimeRateCents / 100) }));
            });
          fetch("/api/directory")
            .then((r) => r.json())
            .then((e) => {
              if (e.ok) setEmployees(e.data);
            });
        }
      });
    const timer = setTimeout(() => {
      void load(1);
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function importOvertime() {
    const [year, m] = month.split("-").map(Number);
    if (!year || !m || !form.employeeId) return;
    const to = new Date(Date.UTC(year, m, 0)).toISOString().slice(0, 10);
    const params = new URLSearchParams({ employeeId: form.employeeId, from: month + "-01", to, overtime: "1" });
    const json = await (await fetch("/api/attendance?" + params)).json();
    if (!json.ok) return toast.error(json.error.message);
    setForm((f) => (f.employeeId === form.employeeId ? { ...f, minutes: String(json.data), payPeriod: month } : f));
    toast.success(json.data + " minuta shtesë");
  }
  async function create(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        employeeId: form.employeeId,
        payPeriod: form.payPeriod,
        paymentDate: form.paymentDate,
        bonusCents: parseMoneyToCents(form.bonus),
        overtimeMinutes: Number(form.minutes),
        overtimeRateCents: parseMoneyToCents(form.rate),
        grossCents: parseMoneyToCents(form.gross),
        deductionCents: parseMoneyToCents(form.deduction),
        reference: form.reference,
        notes: form.notes,
      }),
    });
    const json = await res.json();
    if (json.ok) {
      toast.success("Pagesa u ruajt.");
      setShowForm(false);
      void load(1);
      setPage(1);
    } else toast.error(json.error.message);
  }

  return (
    <div>
      <PageHeader
        title={sq.payments.title}
        description={`${total} ${sq.nav.payments.toLowerCase()}`}
        actions={canManage ? <Button onClick={() => setShowForm((v) => !v)}>{sq.payments.add}</Button> : null}
      />

      <div className="ek-metrics ek-costs">
        <KpiCard icon={Wallet} label={sq.payments.totalPaid} value={money(summary.paid)} />
        <KpiCard icon={CircleDollarSign} label={sq.payments.currentMonth} value={money(summary.current)} />
        <KpiCard
          icon={Clock3}
          label={sq.payments.pendingAmount}
          value={money(summary.pending)}
          tone={summary.pending ? "warning" : "default"}
        />
        <KpiCard icon={Wallet} label={sq.common.lastMonth} value={money(summary.last)} />
      </div>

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
                  onChange={(e) => setForm({ ...form, employeeId: e.target.value, minutes: "0" })}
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
                <Input
                  required
                  value={form.payPeriod}
                  onChange={(e) => setForm({ ...form, payPeriod: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{sq.common.date}</Label>
                <Input
                  type="date"
                  required
                  value={form.paymentDate}
                  onChange={(e) => setForm({ ...form, paymentDate: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Paga bazë · {currency}</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={form.gross}
                  onChange={(e) => setForm({ ...form, gross: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Bonus</Label>
                <Input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  value={form.bonus}
                  onChange={(e) => setForm({ ...form, bonus: e.target.value })}
                />
              </div>
              <div>
                <Label>Minuta shtesë</Label>
                <Input
                  type="number"
                  required
                  min="0"
                  max="44640"
                  value={form.minutes}
                  onChange={(e) => setForm({ ...form, minutes: e.target.value })}
                />
              </div>
              <div>
                <Label>Tarifa për orë shtesë</Label>
                <Input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  value={form.rate}
                  onChange={(e) => setForm({ ...form, rate: e.target.value })}
                />
              </div>
              <div>
                <Label>{sq.payments.deductions}</Label>
                <Input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.deduction}
                  onChange={(e) => setForm({ ...form, deduction: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{sq.payments.reference}</Label>
                <Input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
              </div>
              <div className="sm:col-span-3 flex flex-wrap gap-3 items-center">
                <label>
                  Muaji i prezencës
                  <input
                    className="ml-3 rounded-lg border border-[var(--border)] p-2"
                    type="month"
                    value={month}
                    onChange={(e) => setMonth(e.target.value)}
                  />
                </label>
                <Button type="button" variant="outline" disabled={!form.employeeId || !month} onClick={importOvertime}>
                  Merr minutat shtesë dhe periudhën
                </Button>
              </div>
              <div className="sm:col-span-3 ek-row">
                <p className="col-span-full text-sm font-semibold">
                  Bazë + bonus + orë shtesë − zbritje ={" "}
                  {money(
                    payroll(
                      parseMoneyToCents(form.gross),
                      parseMoneyToCents(form.bonus),
                      Number(form.minutes),
                      parseMoneyToCents(form.rate),
                      parseMoneyToCents(form.deduction),
                    ).net,
                  )}
                </p>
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
                    <td>
                      {p.payPeriod}
                      <a className="ek-link block" href={"/payments/" + p.id}>
                        Fletëpagesa ↗
                      </a>
                    </td>
                    <td>{formatDate(p.paymentDate)}</td>
                    <td>{money(p.grossCents)}</td>
                    <td>{money(p.deductionCents)}</td>
                    <td className="font-semibold">{money(p.netCents)}</td>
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
          <Pager
            page={page}
            total={total}
            onPage={(n) => {
              setPage(n);
              void load(n);
            }}
          />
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
