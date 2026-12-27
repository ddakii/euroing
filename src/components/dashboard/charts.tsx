"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMoney } from "@/lib/money";
import { sq } from "@/lib/i18n/sq";
import styles from "./dashboard.module.css";

const grid = "#e1e8e5";
const ink = "#19483f";
const brand = "#008369";
const muted = "#5a706a";

function ChartTooltip({
  active,
  payload,
  label,
  formatter,
}: {
  active?: boolean;
  payload?: { name?: string; value?: number; color?: string }[];
  label?: string;
  formatter?: (value: number) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-xs shadow-[var(--shadow)]">
      <p className="mb-1 font-medium text-[var(--ink)]">{label}</p>
      {payload.map((item) => (
        <p key={item.name} className="text-[var(--muted)]">
          {item.name}: {formatter ? formatter(Number(item.value ?? 0)) : item.value}
        </p>
      ))}
    </div>
  );
}

type Attendance = { date: string; present: number; absent: number }[];

const absent = "#ed995d";

export function AttendanceChart({ attendance }: { attendance: Attendance }) {
  return (
    <section className={styles.attendance}>
      <h2 className="text-base font-bold">{sq.dashboard.attendanceChart}</h2>
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-[var(--muted)]">
        <span><i style={{ background: brand }} />Prezentë</span>
        <span><i style={{ background: absent }} />Mungojnë</span>
      </div>
      {attendance.length ? (
        <div className="mt-5 min-h-48 flex-1">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={attendance} barCategoryGap="22%" margin={{ top: 6, right: 6 }}>
              <CartesianGrid strokeDasharray="3 4" stroke={grid} vertical={false} />
              <XAxis minTickGap={14} dataKey="date" tickFormatter={(date: string) => date.slice(5).split("-").reverse().join(".")}
                tick={{ fontSize: 11, fill: muted }} tickMargin={10} axisLine={false} tickLine={false} />
              <YAxis width={32} allowDecimals={false} tick={{ fontSize: 11, fill: muted }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: "#edf5f1" }} />
              <Bar stackId="attendance" dataKey="present" fill={brand} maxBarSize={34} name="Prezentë" isAnimationActive={false} />
              <Bar stackId="attendance" dataKey="absent" fill={absent} maxBarSize={34} name="Mungojnë" isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="grid min-h-36 flex-1 place-items-center text-sm text-[var(--muted)]">{sq.attendance.empty}</p>
      )}
    </section>
  );
}

export function DashboardCharts({
  payroll,
  timeOff,
  inventory,
  maintenance,
  currency,
}: {
  payroll: { month: string; netCents: number }[];
  timeOff: { type: string; days: number }[];
  inventory: { date: string; qty: number }[];
  maintenance: { month: string; costCents: number }[];
  currency: string;
}) {
  return (
    <div className={styles.split}>
      <ChartCard empty={!payroll.length} title={sq.dashboard.payrollChart}>
        <ResponsiveContainer width="100%" height={206}>
          <BarChart data={payroll.map((p) => ({ ...p, value: p.netCents / 100 }))}>
            <CartesianGrid strokeDasharray="3 3" stroke={grid} vertical={false} />
            <XAxis minTickGap={14} dataKey="month" tick={{ fontSize: 11, fill: muted }} axisLine={false} tickLine={false} />
            <YAxis width={48} tick={{ fontSize: 11, fill: muted }} axisLine={false} tickLine={false} />
            <Tooltip content={<ChartTooltip formatter={(v) => formatMoney(Math.round(v * 100), currency)} />} />
            <Bar isAnimationActive={false} maxBarSize={44} dataKey="value" fill={brand} radius={[6, 6, 0, 0]} name="Neto" />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
      <ChartCard empty={!timeOff.length} title={sq.dashboard.timeOffChart}>
        <ResponsiveContainer width="100%" height={206}>
          <BarChart data={timeOff}>
            <CartesianGrid strokeDasharray="3 3" stroke={grid} vertical={false} />
            <XAxis minTickGap={14} dataKey="type" tick={{ fontSize: 11, fill: muted }} axisLine={false} tickLine={false} />
            <YAxis width={48} allowDecimals={false} tick={{ fontSize: 11, fill: muted }} axisLine={false} tickLine={false} />
            <Tooltip content={<ChartTooltip />} />
            <Bar isAnimationActive={false} maxBarSize={44} dataKey="days" fill={ink} radius={[6, 6, 0, 0]} name="Ditë" />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
      <ChartCard empty={!maintenance.length} title={sq.dashboard.maintenanceChart}>
        <ResponsiveContainer width="100%" height={206}>
          <BarChart data={maintenance.map((m) => ({ ...m, value: m.costCents / 100 }))}>
            <CartesianGrid strokeDasharray="3 3" stroke={grid} vertical={false} />
            <XAxis minTickGap={14} dataKey="month" tick={{ fontSize: 11, fill: muted }} axisLine={false} tickLine={false} />
            <YAxis width={48} tick={{ fontSize: 11, fill: muted }} axisLine={false} tickLine={false} />
            <Tooltip content={<ChartTooltip formatter={(v) => formatMoney(Math.round(v * 100), currency)} />} />
            <Bar isAnimationActive={false} maxBarSize={44} dataKey="value" fill={ink} radius={[6, 6, 0, 0]} name="Kosto" />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
      <ChartCard empty={!inventory.length} title={sq.dashboard.inventoryChart}>
        <ResponsiveContainer width="100%" height={206}>
          <LineChart data={inventory}>
            <CartesianGrid strokeDasharray="3 3" stroke={grid} vertical={false} />
            <XAxis minTickGap={14} dataKey="date" tick={{ fontSize: 11, fill: muted }} axisLine={false} tickLine={false} />
            <YAxis width={48} allowDecimals={false} tick={{ fontSize: 11, fill: muted }} axisLine={false} tickLine={false} />
            <Tooltip content={<ChartTooltip />} />
            <Line isAnimationActive={false} type="monotone" dataKey="qty" stroke={brand} strokeWidth={2} dot={inventory.length === 1} name="Lëvizje" />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
}

function ChartCard({ title, empty, children }: { title: string; empty: boolean; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {empty ? (
          <p className="grid h-[206px] place-items-center text-sm text-[var(--muted)]">{sq.common.empty}</p>
        ) : children}
      </CardContent>
    </Card>
  );
}
