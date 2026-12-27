"use client";
import { workspaceFetch } from "@/lib/workspace-fetch";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { toast } from "sonner";
import { TableSkeleton } from "@/components/shared/loading-skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { Tabs } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { TableShell } from "@/components/ui/table-shell";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/timezone";
import { sq } from "@/lib/i18n/sq";

type Tab = "overview" | "payments" | "attendance" | "timeoff" | "requests" | "documents" | "messages";

type Employee = {
  history: { createdAt: string; action: string; from?: string; to?: string; department?: string }[];
  canManage: boolean;
  id: string;
  employeeNumber: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  address: string | null;
  position: string;
  hireDate: string;
  dateOfBirth: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  status: string;
  department: { name: string } | null;
  manager: { firstName: string; lastName: string } | null;
  user: { email: string; role: string };
  timeOffBalances: { type: string; allowance: number; used: number; year: number }[];
};

type Payment = {
  id: string;
  payPeriod: string;
  paymentDate: string;
  grossCents: number;
  netCents: number;
  status: string;
};
type Attendance = {
  id: string;
  date: string;
  status: string;
  clockIn: string | null;
  clockOut: string | null;
  totalMinutes: number | null;
};
type TimeOff = { id: string; type: string; startDate: string; endDate: string; days: number; status: string };
type RequestRow = { id: string; title: string; type: string; status: string; createdAt: string };
type Doc = { fileKey: string; id: string; title: string; category: string; createdAt: string };

export default function EmployeeProfilePage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [tab, setTab] = useState<Tab>("overview");
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [timeOff, setTimeOff] = useState<TimeOff[]>([]);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [documents, setDocuments] = useState<Doc[]>([]);

  useEffect(() => {
    workspaceFetch(`/api/employees/${id}`)
      .then((r) => r.json())
      .then((j) => {
        if (!j.ok) setError(j.error.message);
        else setEmployee(j.data);
      })
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (!employee) return;
    const q = `employeeId=${id}&take=50`;
    workspaceFetch(`/api/payments?${q}`)
      .then((r) => r.json())
      .then((j) => {
        if (j.ok) setPayments(j.data.items);
      });
    workspaceFetch(`/api/attendance?${q}`)
      .then((r) => r.json())
      .then((j) => {
        if (j.ok) setAttendance(j.data.items);
      });
    if (tab === "timeoff") {
      workspaceFetch(`/api/time-off?${q}`)
        .then((r) => r.json())
        .then((j) => {
          if (j.ok) setTimeOff(j.data.items);
        });
    }
    if (tab === "requests") {
      workspaceFetch(`/api/requests?${q}`)
        .then((r) => r.json())
        .then((j) => {
          if (j.ok) setRequests(j.data.items);
        });
    }
    if (tab === "documents") {
      workspaceFetch(`/api/documents?${q}`)
        .then((r) => r.json())
        .then((j) => {
          if (j.ok) setDocuments(j.data.items);
        });
    }
  }, [tab, employee, id]);

  const tabs: { id: Tab; label: string }[] = [
    { id: "overview", label: sq.employees.overview },
    { id: "payments", label: sq.payments.title },
    { id: "attendance", label: sq.attendance.title },
    { id: "timeoff", label: sq.timeOff.title },
    { id: "requests", label: sq.requests.title },
    { id: "documents", label: sq.nav.documents },
    { id: "messages", label: sq.messages.title },
  ];

  if (loading) return <TableSkeleton />;
  if (error || !employee) return <EmptyState title={error ?? sq.common.error} />;

  const vacation = employee.timeOffBalances.find((b) => b.type === "VACATION");
  const present = attendance.filter(
    (a) => a.status === "PRESENT" || a.status === "LATE" || a.status === "HALF_DAY",
  ).length;
  const attendancePct = attendance.length ? ((present / attendance.length) * 100).toFixed(1) : "—";
  const paid = payments.filter((p) => p.status === "PAID").reduce((s, p) => s + p.netCents, 0);

  return (
    <div>
      <div className="mb-6 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow)]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <Avatar firstName={employee.firstName} lastName={employee.lastName} size="xl" />
          <div className="min-w-0 flex-1">
            <h1 className="text-[30px] font-semibold tracking-[-0.03em] text-[var(--ink)]">
              {employee.firstName} {employee.lastName}
            </h1>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {employee.position} · {employee.department?.name ?? "—"} · {employee.employeeNumber}
            </p>
          </div>
          <StatusBadge status={employee.status} />
        </div>
      </div>

      <details className="ek-panel mb-5">
        <summary>Historiku i punësimit dhe kontaktet</summary>
        {employee.canManage && (
          <form
            className="ek-form sm:grid-cols-2 mb-6"
            onSubmit={async (e) => {
              e.preventDefault();
              const data = Object.fromEntries(new FormData(e.currentTarget));
              const res = await workspaceFetch("/api/employees/" + employee.id, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(data),
              });
              const j = await res.json();
              if (!j.ok) return toast.error(j.error.message);
              const updated = await (await workspaceFetch("/api/employees/" + employee.id)).json();
              if (updated.ok) setEmployee(updated.data);
            }}
          >
            <label>
              Pozicioni
              <input required name="position" defaultValue={employee.position} />
            </label>
            <label>
              Telefoni
              <input name="phone" defaultValue={employee.phone ?? ""} />
            </label>
            <label>
              Kontakt emergjence
              <input name="emergencyContactName" defaultValue={employee.emergencyContactName ?? ""} />
            </label>
            <label>
              Telefoni i emergjencës
              <input name="emergencyContactPhone" defaultValue={employee.emergencyContactPhone ?? ""} />
            </label>
            <button className="ek-button">Ruaj profilin</button>
          </form>
        )}
        {employee.history.map((h, i) => (
          <div className="ek-line" key={i}>
            <span>{formatDate(h.createdAt)}</span>
            <b>
              {h.action === "employee.transferred"
                ? "Ndryshim organizativ"
                : h.action === "employee.created"
                  ? "Profil i krijuar"
                  : h.action === "employee.deactivated"
                    ? "Çaktivizim"
                    : "Përditësim"}
            </b>
            {h.department} {h.from && h.from !== h.to ? "nga " + h.from + " në " + h.to : null}
          </div>
        ))}
        <div className="ek-line">
          <span>{formatDate(employee.hireDate)}</span>
          <b>Fillimi i punës</b>
        </div>
      </details>
      <Tabs items={tabs} value={tab} onChange={(id) => setTab(id as Tab)} />

      {tab === "overview" ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardContent className="pt-5">
                <p className="text-[12px] uppercase tracking-[0.06em] text-[var(--muted)]">{sq.timeOff.VACATION}</p>
                <p className="mt-2 text-[28px] font-semibold tracking-[-0.03em] text-[var(--ink)]">
                  {vacation ? vacation.allowance - vacation.used : 0}
                </p>
                <p className="mt-1 text-[13px] text-[var(--muted)]">
                  {vacation?.allowance ?? 0} {sq.common.allocated} · {vacation?.used ?? 0} {sq.dashboard.used}
                </p>
                {vacation ? (
                  <div className="mt-3">
                    <Progress value={vacation.used} max={vacation.allowance || 1} />
                  </div>
                ) : null}
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-5">
                <p className="text-[12px] uppercase tracking-[0.06em] text-[var(--muted)]">{sq.attendance.title}</p>
                <p className="mt-2 text-[28px] font-semibold tracking-[-0.03em] text-[var(--ink)]">
                  {attendancePct}
                  {attendance.length ? "%" : ""}
                </p>
                <p className="mt-1 text-[13px] text-[var(--muted)]">{sq.common.thisMonth}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-5">
                <p className="text-[12px] uppercase tracking-[0.06em] text-[var(--muted)]">{sq.payments.title}</p>
                <p className="mt-2 text-[28px] font-semibold tracking-[-0.03em] text-[var(--ink)]">
                  {formatMoney(paid)}
                </p>
                <p className="mt-1 text-[13px] text-[var(--muted)]">{sq.payments.totalPaid}</p>
              </CardContent>
            </Card>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>{sq.employees.personal}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <Row label={sq.common.email} value={employee.user.email} />
                <Row label={sq.common.phone} value={employee.phone ?? "—"} />
                <Row label="Adresa" value={employee.address ?? "—"} />
                <Row label="Data e lindjes" value={employee.dateOfBirth ? formatDate(employee.dateOfBirth) : "—"} />
                <Row
                  label={sq.employees.emergency}
                  value={
                    employee.emergencyContactName
                      ? `${employee.emergencyContactName} · ${employee.emergencyContactPhone ?? ""}`
                      : "—"
                  }
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>{sq.employees.employment}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <Row label={sq.common.status} value={<StatusBadge status={employee.status} />} />
                <Row label={sq.common.department} value={employee.department?.name ?? "—"} />
                <Row
                  label={sq.common.manager}
                  value={employee.manager ? `${employee.manager.firstName} ${employee.manager.lastName}` : "—"}
                />
                <Row label={sq.employees.hireDate} value={formatDate(employee.hireDate)} />
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}

      {tab === "payments" ? (
        <DataTable
          empty={sq.payments.empty}
          headers={[sq.payments.period, sq.common.date, sq.payments.gross, sq.payments.net, sq.common.status]}
          rows={payments.map((p) => [
            p.payPeriod,
            formatDate(p.paymentDate),
            formatMoney(p.grossCents),
            formatMoney(p.netCents),
            <StatusBadge key={p.id} status={p.status} />,
          ])}
        />
      ) : null}

      {tab === "attendance" ? (
        <DataTable
          empty={sq.attendance.empty}
          headers={[
            sq.common.date,
            sq.common.status,
            sq.attendance.clockIn,
            sq.attendance.clockOut,
            sq.attendance.totalHours,
          ]}
          rows={attendance.map((a) => [
            formatDate(a.date),
            <StatusBadge key={a.id} status={a.status} />,
            a.clockIn ? formatDate(a.clockIn) : "—",
            a.clockOut ? formatDate(a.clockOut) : "—",
            a.totalMinutes != null ? (a.totalMinutes / 60).toFixed(1) : "—",
          ])}
        />
      ) : null}

      {tab === "timeoff" ? (
        <DataTable
          empty={sq.timeOff.empty}
          headers={[sq.timeOff.type, sq.timeOff.start, sq.timeOff.end, sq.timeOff.days, sq.common.status]}
          rows={timeOff.map((t) => [
            sq.timeOff[t.type as keyof typeof sq.timeOff] ?? t.type,
            formatDate(t.startDate),
            formatDate(t.endDate),
            String(t.days),
            <StatusBadge key={t.id} status={t.status} />,
          ])}
        />
      ) : null}

      {tab === "requests" ? (
        <DataTable
          empty={sq.requests.empty}
          headers={[sq.common.name, sq.timeOff.type, sq.common.date, sq.common.status]}
          rows={requests.map((r) => [
            r.title,
            sq.requests[r.type as keyof typeof sq.requests] ?? r.type,
            formatDate(r.createdAt),
            <StatusBadge key={r.id} status={r.status} />,
          ])}
        />
      ) : null}

      {tab === "documents" ? (
        <DataTable
          empty={sq.empty.documents}
          headers={[sq.common.name, sq.timeOff.type, sq.common.date]}
          rows={documents.map((d) => [
            d.fileKey ? (
              <a className="ek-link" href={"/api/files/" + d.fileKey}>
                {d.title}
              </a>
            ) : (
              d.title
            ),
            d.category,
            formatDate(d.createdAt),
          ])}
        />
      ) : null}

      {tab === "messages" ? <EmptyState title={sq.messages.empty} description={sq.messages.write} /> : null}
      {tab === "messages" ? (
        <div className="mt-4 text-center">
          <Link href="/messages" className="text-sm font-medium text-[var(--primary)]">
            {sq.messages.title}
          </Link>
        </div>
      ) : null}
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-[var(--muted)]">{label}</span>
      <span className="text-right font-medium text-[var(--ink)]">{value}</span>
    </div>
  );
}

function DataTable({ empty, headers, rows }: { empty: string; headers: string[]; rows: React.ReactNode[][] }) {
  if (rows.length === 0) return <EmptyState title={empty} />;
  return (
    <TableShell>
      <table>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </TableShell>
  );
}
