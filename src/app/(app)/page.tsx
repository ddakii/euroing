import { AttendanceClock } from "@/components/attendance-clock";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, Boxes, Bus, CalendarDays, ClipboardCheck, Users, Wallet } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { KpiCard } from "@/components/ui/kpi-card";
import { Avatar } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { DashboardCharts } from "@/components/dashboard/charts";
import { getSessionUser } from "@/lib/auth/session";
import { getDashboardData } from "@/server/dashboard";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/timezone";
import { greetingNow } from "@/lib/greeting";
import { EMPLOYEE_HOME_ACTIONS } from "@/lib/access";
import { sq } from "@/lib/i18n/sq";
import { db } from "@/lib/db";

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const data = await getDashboardData(user);
  const hello = greetingNow(user.timezone);

  if (user.role === "EMPLOYEE") {
    const assigned = user.employeeId
      ? await db.vehicleAssignment.findFirst({
          where: { employeeId: user.employeeId, endDate: null },
          include: { vehicle: true },
        })
      : null;
    const remaining = data.timeOffBalance ? data.timeOffBalance.allowance - data.timeOffBalance.used : 0;

    return (
      <div className="space-y-7">
        <div className="animate-rise">
          <h1 className="text-[32px] font-semibold tracking-[-0.03em] text-[var(--ink)]">
            {hello}, {user.firstName}
          </h1>
          <p className="mt-1.5 text-sm text-[var(--muted)]">{sq.dashboard.employeeSubtitle}</p>
        </div>
        <AttendanceClock/>

        <div className="grid gap-3 sm:grid-cols-2">
          {EMPLOYEE_HOME_ACTIONS.map((action) => (
            <Link
              key={action.href}
              href={action.href}
              className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)] transition-all hover:-translate-y-0.5 hover:shadow-[var(--shadow-hover)]"
            >
              <p className="text-[17px] font-semibold tracking-[-0.02em] text-[var(--ink)]">{action.label}</p>
              <p className="mt-1 text-sm text-[var(--muted)]">{action.hint}</p>
            </Link>
          ))}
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
              <Link href="/time-off" className="inline-flex h-11 items-center justify-center rounded-[10px] bg-[var(--primary)] px-5 text-sm font-medium text-white">
                {sq.timeOff.request}
              </Link>
            </CardContent>
          </Card>
        ) : null}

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
          <CardContent className="space-y-3">
            {data.announcements.length === 0 ? (
              <EmptyState title="Nuk ka njoftime të reja." />
            ) : (
              data.announcements.map((a) => (
                <div key={a.id} className="rounded-[12px] border border-[var(--border)] p-4">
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
              <div className="flex items-center justify-between">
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
    );
  }

  const stats = [
    { label: sq.dashboard.totalEmployees, value: data.stats.totalEmployees, icon: Users, hint: `${data.stats.activeEmployees} ${sq.dashboard.activeEmployees.toLowerCase()}`, tone: "default" as const },
    { label: sq.dashboard.activeEmployees, value: data.stats.activeEmployees, icon: Users, hint: `${data.stats.onLeave} ${sq.dashboard.onLeave.toLowerCase()}`, tone: "success" as const },
    { label: sq.dashboard.pendingRequests, value: data.stats.pendingRequests, icon: ClipboardCheck, hint: data.stats.pendingRequests ? sq.dashboard.needsReview : sq.common.allClear, tone: data.stats.pendingRequests ? "warning" as const : "default" as const },
    { label: sq.dashboard.vehicles, value: data.stats.vehicles, icon: Bus, hint: `${data.stats.vehiclesAttention} ${sq.common.attention.toLowerCase()}`, tone: data.stats.vehiclesAttention ? "warning" as const : "default" as const },
    { label: sq.dashboard.vehiclesAttention, value: data.stats.vehiclesAttention, icon: AlertTriangle, hint: sq.common.thisMonth, tone: data.stats.vehiclesAttention ? "danger" as const : "default" as const },
    { label: sq.dashboard.lowStock, value: data.stats.lowStock, icon: Boxes, hint: `${data.stats.pendingInventory} ${sq.dashboard.pendingInventory.toLowerCase()}`, tone: data.stats.lowStock ? "warning" as const : "default" as const },
    { label: sq.dashboard.onLeave, value: data.stats.onLeave, icon: CalendarDays, hint: sq.common.today, tone: "default" as const },
    { label: sq.dashboard.pendingInventory, value: data.stats.pendingInventory, icon: Wallet, hint: sq.common.needsAction, tone: data.stats.pendingInventory ? "warning" as const : "default" as const },
  ];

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
    <div className="space-y-7">
      <div className="animate-rise">
        <h1 className="text-[32px] font-semibold tracking-[-0.03em] text-[var(--ink)]">
          {hello}, {user.firstName}
        </h1>
        <p className="mt-1.5 text-sm text-[var(--muted)]">{sq.dashboard.subtitle}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <KpiCard key={stat.label} icon={stat.icon} label={stat.label} value={stat.value} hint={stat.hint} tone={stat.tone} />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[var(--warning)]" />
              {sq.common.attention}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.attention.length === 0 ? (
              <EmptyState title={sq.dashboard.caughtUp} description={sq.empty.vehicles} />
            ) : (
              data.attention.map((item, i) => (
                <Link
                  key={`${item.href}-${i}`}
                  href={item.href}
                  className="flex items-start justify-between gap-3 rounded-[12px] border border-[var(--border)] p-3 transition-colors hover:bg-[var(--hover)]"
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
        <Card>
          <CardHeader>
            <CardTitle>{sq.dashboard.announcements}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.announcements.length === 0 ? (
              <EmptyState title="Nuk ka njoftime." />
            ) : (
              data.announcements.map((a) => (
                <div key={a.id} className="rounded-[12px] border border-[var(--border)] p-3">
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
        attendance={data.charts.attendance}
        payroll={data.charts.payroll}
        timeOff={data.charts.timeOff}
        inventory={data.charts.inventory}
        maintenance={data.charts.maintenance}
        currency={user.currency}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{sq.dashboard.activity}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {activity.length === 0 ? (
              <EmptyState title={sq.dashboard.caughtUp} />
            ) : (
              activity.map((item) => (
                <div key={item.id} className="flex items-center gap-3">
                  <Avatar firstName={item.firstName} lastName={item.lastName} size="sm" />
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
            <CardTitle>{sq.dashboard.recentRequests}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.recentRequests.length === 0 ? (
              <EmptyState title={sq.requests.empty} />
            ) : (
              data.recentRequests.map((r) => (
                <Link key={r.id} href={`/requests/${r.id}`} className="flex items-center justify-between rounded-[12px] px-2 py-2 hover:bg-[var(--hover)]">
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
      </div>
    </div>
  );
}
