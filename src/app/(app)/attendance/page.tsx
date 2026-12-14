"use client";

import { Monitor } from "@/components/attendance-monitor";
import { AttendanceClock } from "@/components/attendance-clock";
import { toast } from "sonner";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { TableSkeleton } from "@/components/shared/loading-skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { KpiCard } from "@/components/ui/kpi-card";
import { TableShell } from "@/components/ui/table-shell";
import { formatDate } from "@/lib/timezone";
import { CalendarDays, Clock, UserMinus, UserCheck } from "lucide-react";
import { sq } from "@/lib/i18n/sq";

type Row = {
  id: string;
  date: string;
  status: string;
  clockIn: string | null;
  clockOut: string | null;
  totalMinutes: number | null;
  notes: string | null;
  employee: { id: string; firstName: string; lastName: string };
};

type Emp = { id: string; firstName: string; lastName: string };

const selectClass =
  "h-10 w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-sm";

export default function AttendancePage() {
  const [admin, setAdmin] = useState(false);
  const [worker, setWorker] = useState(false);
  const [revision, setRevision] = useState(0);
  const [items, setItems] = useState<Row[]>([]);
  const [calendarItems, setCalendarItems] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [canManage, setCanManage] = useState(false);
  const [employees, setEmployees] = useState<Emp[]>([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [form, setForm] = useState({
    employeeId: "",
    date: "",
    status: "PRESENT",
    clockIn: "",
    clockOut: "",
    notes: "",
  });

  async function load(next = 1) {
    setLoading(true);
    const params = new URLSearchParams({ page: String(next) });
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    const res = await fetch(`/api/attendance?${params}`);
    const json = await res.json();
    if (json.ok) {
      setItems(json.data.items);
      setTotal(json.data.total);
    }
    const calParams = new URLSearchParams({ take: "100" });
    if (from) calParams.set("from", from);
    if (to) calParams.set("to", to);
    const cal = await fetch(`/api/attendance?${calParams}`);
    const calJson = await cal.json();
    if (calJson.ok) setCalendarItems(calJson.data.items);
    setLoading(false);
  }

  async function loadEmployees(exclude: string | null) {
    const list: Emp[] = [];
    for (let page = 1; ; page++) {
      const json = await (await fetch("/api/employees?page=" + page)).json();
      if (!json.ok || !json.data.items.length) break;
      list.push(...json.data.items);
      if (list.length >= json.data.total) break;
    }
    setEmployees(list.filter((e) => e.id !== exclude));
  }

  useEffect(() => {
    fetch("/api/me")
      .then((r) => r.json())
      .then((j) => {
        void load(1);
        const manage = j.ok && ["SUPER_ADMIN", "ADMIN", "MANAGER"].includes(j.data.role);
        setAdmin(j.ok && ["ADMIN", "SUPER_ADMIN"].includes(j.data.role));
        setWorker(j.ok && !!j.data.employeeId);
        setCanManage(manage);
        if (manage) {
          void loadEmployees(j.data.role === "MANAGER" ? j.data.employeeId : null);
        }
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function upsert(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        employeeId: form.employeeId,
        date: form.date,
        status: form.status,
        clockIn: form.clockIn ? new Date(`${form.date}T${form.clockIn}:00`).toISOString() : undefined,
        clockOut: form.clockOut ? new Date(`${form.date}T${form.clockOut}:00`).toISOString() : undefined,
        notes: form.notes,
      }),
    });
    const json = await res.json();
    if (json.ok) {
      void load(page);
      setRevision((r) => r + 1);
      toast.success("Prezenca u ruajt.");
    } else toast.error(json.error.message);
  }

  return (
    <div>
      <PageHeader title={sq.attendance.title} description={`${total} ${sq.nav.attendance.toLowerCase()}`} />
      {worker && <AttendanceClock refresh={() => void load(page)} />}
      {admin && <Monitor revision={revision} />}

      {(() => {
        const present = calendarItems.filter((a) => a.status === "PRESENT").length;
        const absent = calendarItems.filter((a) => a.status === "ABSENT").length;
        const late = calendarItems.filter((a) => a.status === "LATE").length;
        const leave = calendarItems.filter((a) => a.status === "VACATION" || a.status === "SICK").length;
        return (
          <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard icon={UserCheck} label={sq.attendance.present} value={present} tone="success" />
            <KpiCard
              icon={UserMinus}
              label={sq.attendance.absent}
              value={absent}
              tone={absent ? "danger" : "default"}
            />
            <KpiCard icon={Clock} label={sq.attendance.late} value={late} tone={late ? "warning" : "default"} />
            <KpiCard icon={CalendarDays} label={sq.attendance.onLeave} value={leave} />
          </div>
        );
      })()}

      <AttendanceCalendar items={calendarItems} />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        <Button
          variant="outline"
          onClick={() => {
            setPage(1);
            void load(1);
          }}
        >
          {sq.common.filters}
        </Button>
      </div>

      {canManage ? (
        <Card className="mb-6">
          <CardContent className="pt-5">
            <form onSubmit={upsert} className="grid gap-3 sm:grid-cols-3">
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
                <Label>{sq.common.date}</Label>
                <Input
                  type="date"
                  required
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{sq.common.status}</Label>
                <select
                  className={`${selectClass} w-full`}
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                >
                  <option value="PRESENT">{sq.status.PRESENT}</option>
                  <option value="ABSENT">{sq.status.ABSENT}</option>
                  <option value="LATE">{sq.status.LATE}</option>
                  <option value="HALF_DAY">{sq.status.HALF_DAY}</option>
                  <option value="SICK">{sq.status.SICK}</option>
                  <option value="VACATION">{sq.status.VACATION}</option>
                  <option value="HOLIDAY">{sq.status.HOLIDAY}</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>{sq.attendance.clockIn}</Label>
                <Input
                  type="time"
                  value={form.clockIn}
                  onChange={(e) => setForm({ ...form, clockIn: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{sq.attendance.clockOut}</Label>
                <Input
                  type="time"
                  value={form.clockOut}
                  onChange={(e) => setForm({ ...form, clockOut: e.target.value })}
                />
              </div>
              <label>
                Arsyeja e korrigjimit
                <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </label>
              <div className="flex items-end">
                <Button type="submit">{sq.common.save}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {loading ? (
        <TableSkeleton />
      ) : items.length === 0 ? (
        <EmptyState title={sq.attendance.empty} />
      ) : (
        <>
          <TableShell>
            <table>
              <thead>
                <tr>
                  <th>{sq.common.name}</th>
                  <th>{sq.common.date}</th>
                  <th>{sq.common.status}</th>
                  <th>{sq.attendance.totalHours}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((a) => (
                  <tr key={a.id}>
                    <td>
                      {a.employee.firstName} {a.employee.lastName}
                    </td>
                    <td>{formatDate(a.date)}</td>
                    <td>
                      <StatusBadge status={a.status} />
                    </td>
                    <td>{a.totalMinutes != null ? (a.totalMinutes / 60).toFixed(1) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableShell>
          <div className="mt-4 flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page === 1}
              onClick={() => {
                const n = page - 1;
                setPage(n);
                void load(n);
              }}
            >
              Para
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page * 20 >= total}
              onClick={() => {
                const n = page + 1;
                setPage(n);
                void load(n);
              }}
            >
              Tjetra
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function AttendanceCalendar({ items }: { items: Row[] }) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const first = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const startPad = first === 0 ? 6 : first - 1;
  const cells = [...Array(startPad).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const byDay = new Map<number, string>();
  for (const row of items) {
    const d = new Date(row.date);
    if (d.getMonth() === month && d.getFullYear() === year) byDay.set(d.getDate(), row.status);
  }
  const tone: Record<string, string> = {
    PRESENT: "bg-[#eef6f1] text-[#1f7a4d]",
    ABSENT: "bg-[#f8eeee] text-[#9b1c1c]",
    LATE: "bg-[#fbf3e8] text-[#b45309]",
    VACATION: "bg-[#f3f1ed] text-[#3d4f66]",
    SICK: "bg-[#f3f1ed] text-[#3d4f66]",
  };

  return (
    <Card className="mb-6">
      <CardContent className="pt-5">
        <p className="mb-3 text-sm font-medium text-[var(--ink)]">{sq.timeOff.calendar}</p>
        <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-[var(--muted)]">
          {["H", "M", "M", "E", "P", "S", "D"].map((d, i) => (
            <div key={`${d}-${i}`} className="py-1 font-semibold">
              {d}
            </div>
          ))}
          {cells.map((day, i) => {
            const status = day ? byDay.get(day) : undefined;
            return (
              <div
                key={i}
                className={`min-h-9 rounded-lg px-1 py-1.5 text-[12px] ${day ? (status ? (tone[status] ?? "bg-[var(--hover)]") : "bg-[var(--soft)] text-[var(--ink)]") : ""}`}
              >
                {day ?? ""}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
