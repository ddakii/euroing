import { AttendanceClock } from "@/components/attendance-clock";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  CalendarDays,
  ClipboardCheck,
  Clock,
  MessageSquare,
  Wallet,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { Operations, Workforce } from "@/components/dashboard/overview";
import styles from "@/components/dashboard/dashboard.module.css";
import { Avatar } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { AttendanceChart, DashboardCharts } from "@/components/dashboard/charts";
import { getSessionUser } from "@/lib/auth/session";
import { getDashboardData } from "@/server/dashboard";
import { minuteLabel } from "@/lib/work";
import { toCompanyDate } from "@/lib/timezone";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/timezone";
import { greetingNow } from "@/lib/greeting";
import { EMPLOYEE_HOME_ACTIONS } from "@/lib/access";
import { sq } from "@/lib/i18n/sq";
import { db } from "@/lib/db";

const actionIcons = {
  "/schedule": CalendarDays,
  "/tasks": ClipboardCheck,
  "/payments": Wallet,
  "/time-off": CalendarDays,
  "/requests": ClipboardCheck,
  "/attendance": Clock,
  "/messages": MessageSquare,
  "/notifications": Bell,
};

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const data = await getDashboardData(user);
  const hello = greetingNow(user.timezone);

  const header = (
    <header className={styles.heading}>
      <div>
        <h1>
          {hello}, {user.firstName}
        </h1>
        <p>{user.role === "EMPLOYEE" ? sq.dashboard.employeeSubtitle : sq.dashboard.subtitle}</p>
      </div>
      <div className="flex items-center gap-2 text-sm font-semibold">
        <CalendarDays size={16} aria-hidden />
        {new Intl.DateTimeFormat("sq-AL", { dateStyle: "full", timeZone: user.timezone }).format(new Date())}
      </div>
    </header>
  );
  const dashboard = styles.dashboard;

  if (user.role === "EMPLOYEE") {
    const assigned = user.employeeId
      ? await db.vehicleAssignment.findFirst({
          where: { employeeId: user.employeeId, endDate: null },
          include: { vehicle: true },
        })
      : null;
    const date = new Date(toCompanyDate(new Date(), user.timezone));
    const [shift, openTasks] = user.employeeId
      ? await Promise.all([
          db.workShift.findFirst({ where: { employeeId: user.employeeId, date, kind: "SHIFT" } }),
          db.workTask.count({ where: { employeeId: user.employeeId, stage: { not: "DONE" } } }),
        ])
      : [null, 0];
    const remaining = data.timeOffBalance ? data.timeOffBalance.allowance - data.timeOffBalance.used : 0;

    return (
      <div className={dashboard}>
        {header}
        <div className={styles.personal}>
          <div className="grid gap-4">
            <div className={styles.clock}>
              <AttendanceClock />
            </div>
            <div className="ek-panel ek-row">
              <Link className="ek-link" href="/schedule">
                {shift
                  ? "Sot · " + minuteLabel(shift.startMinute) + " – " + minuteLabel(shift.endMinute)
                  : "Pa turn të planifikuar sot"}
              </Link>
              <Link className="ek-link" href="/tasks">
                {openTasks} detyra të hapura →
              </Link>
            </div>
          </div>
          <div className={styles.actions}>
            {EMPLOYEE_HOME_ACTIONS.map((action) => {
              const Icon = actionIcons[action.href];
              return (
                <Link key={action.href} href={action.href}>
                  <Icon size={19} aria-hidden />
                  <div>
                    <p className="text-sm font-bold">{action.label}</p>
                    <p className="text-xs text-[var(--muted)]">{action.hint}</p>
                  </div>
                  <ArrowUpRight size={16} className="ml-auto" aria-hidden />
                </Link>
              );
            })}
          </div>
        </div>

        {data.timeOffBalance ? (
          <Card>
            <CardContent className="flex flex-col gap-4 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 flex-1">
                <p className="text-[18px] font-semibold text-[var(--ink)]">{sq.dashboard.myTimeOff}</p>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {remaining} {sq.dashboard.remaining} / {data.timeOffBalance.allowance} {sq.common.allocated}
                </p>
                <div className="mt-3 max-w-sm">
                  <Progress value={data.timeOffBalance.used} max={data.timeOffBalance.allowance || 1} />
                </div>
              </div>
              <Link
                href="/time-off"
                className="inline-flex h-11 items-center justify-center rounded-[10px] bg-[var(--primary)] px-5 text-sm font-medium text-white"
              >
                {sq.timeOff.request}
              </Link>
            </CardContent>
          </Card>
        ) : null}

        <div className={styles.details}>
          {assigned ? (
            <Card>
              <CardHeader>
                <CardTitle>{sq.nav.myVehicle}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-lg font-semibold text-[var(--ink)]">
                  {assigned.vehicle.make} {assigned.vehicle.model}
                </p>
                <p className="text-sm text-[var(--muted)]">
                  {sq.vehicles.plate}: {assigned.vehicle.licensePlate}
                </p>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>{sq.dashboard.announcements}</CardTitle>
            </CardHeader>
            <CardContent className={styles.list}>
              {data.announcements.length === 0 ? (
                <EmptyState title="Nuk ka njoftime të reja." />
              ) : (
                data.announcements.map((a) => (
                  <div key={a.id} className="py-3">
                    <p className="font-semibold text-[var(--ink)]">{a.title}</p>
                    <p className="mt-1 text-sm text-[var(--muted)]">{a.message}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Pagesa e fundit</CardTitle>
            </CardHeader>
            <CardContent>
              {data.recentPayments[0] ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[28px] font-semibold tracking-[-0.03em] text-[var(--ink)]">
                      {formatMoney(data.recentPayments[0].netCents, user.currency)}
                    </p>
                    <p className="text-sm text-[var(--muted)]">{data.recentPayments[0].payPeriod}</p>
                  </div>
                  <Link href="/payments" className="text-sm font-medium text-[var(--primary)]">
                    {sq.common.viewAll}
                  </Link>
                </div>
              ) : (
                <EmptyState title={sq.payments.empty} />
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const activity = [
    ...data.recentPayments.map((p) => ({
      id: `pay-${p.id}`,
      title: `${p.employee.firstName} ${p.employee.lastName}`,
      detail: `${sq.payments.title} · ${p.payPeriod}`,
      time: p.paymentDate,
      status: p.status,
      firstName: p.employee.firstName,
      lastName: p.employee.lastName,
    })),
    ...data.recentRequests.map((r) => ({
      id: `req-${r.id}`,
      title: r.title,
      detail: `${r.employee.firstName} ${r.employee.lastName}`,
      time: r.createdAt,
      status: r.status,
      firstName: r.employee.firstName,
      lastName: r.employee.lastName,
    })),
  ]
    .sort((a, b) => +new Date(b.time) - +new Date(a.time))
    .slice(0, 8);

  return (
    <div className={dashboard}>
      {header}
      <div className={styles.overview}>
        <Workforce stats={data.stats} />
        <AttendanceChart attendance={data.charts.attendance} />
      </div>
      <Operations stats={data.stats} />

      <div className={styles.split}>
        <Card>
          <CardHeader>
            <CardTitle>{sq.dashboard.activity}</CardTitle>
          </CardHeader>
          <CardContent className={styles.list}>
            {activity.length === 0 ? (
              <EmptyState title={sq.dashboard.caughtUp} />
            ) : (
              activity.map((item) => (
                <div key={item.id} className="flex items-center gap-3 py-3">
                  <Avatar
                    firstName={item.firstName}
                    lastName={item.lastName}
                    size="sm"
                    className="bg-[var(--soft)] text-[var(--primary-dark)]"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-[var(--ink)]">{item.title}</p>
                    <p className="truncate text-[12px] text-[var(--muted)]">
                      {item.detail} · {formatDate(item.time, user.timezone, user.dateFormat)}
                    </p>
                  </div>
                  <StatusBadge status={item.status} />
                </div>
              ))
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[var(--warning)]" />
              {sq.common.attention}
            </CardTitle>
          </CardHeader>
          <CardContent className={styles.list}>
            {data.attention.length === 0 ? (
              <EmptyState title={sq.dashboard.caughtUp} description={sq.empty.vehicles} />
            ) : (
              data.attention.map((item, i) => (
                <Link
                  key={`${item.href}-${i}`}
                  href={item.href}
                  className="flex items-start justify-between gap-3 py-3 transition-colors hover:bg-[var(--hover)]"
                >
                  <div>
                    <p className="text-sm font-medium text-[var(--ink)]">{item.title}</p>
                    <p className="text-[13px] text-[var(--muted)]">{item.detail}</p>
                  </div>
                  <StatusBadge status={item.severity} />
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>
      <div className={styles.split}>
        <Card>
          <CardHeader>
            <CardTitle>{sq.dashboard.recentRequests}</CardTitle>
          </CardHeader>
          <CardContent className={styles.list}>
            {data.recentRequests.length === 0 ? (
              <EmptyState title={sq.requests.empty} />
            ) : (
              data.recentRequests.map((r) => (
                <Link
                  key={r.id}
                  href={`/requests/${r.id}`}
                  className="flex items-center justify-between gap-2 py-3 hover:bg-[var(--hover)]"
                >
                  <div>
                    <p className="text-sm font-medium text-[var(--ink)]">{r.title}</p>
                    <p className="text-[12px] text-[var(--muted)]">
                      {r.employee.firstName} {r.employee.lastName}
                    </p>
                  </div>
                  <StatusBadge status={r.status} />
                </Link>
              ))
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{sq.dashboard.announcements}</CardTitle>
          </CardHeader>
          <CardContent className={styles.list}>
            {data.announcements.length === 0 ? (
              <EmptyState title="Nuk ka njoftime." />
            ) : (
              data.announcements.map((a) => (
                <div key={a.id} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-[var(--ink)]">{a.title}</p>
                    <StatusBadge status={a.priority} />
                  </div>
                  <p className="mt-1 text-sm text-[var(--muted)]">{a.message}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <DashboardCharts
        payroll={data.charts.payroll}
        timeOff={data.charts.timeOff}
        inventory={data.charts.inventory}
        maintenance={data.charts.maintenance}
        currency={user.currency}
      />
    </div>
  );
}
