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

const grid = "#ece6dc";
const ink = "#12151c";
const brand = "#1a8192";
const muted = "#6b645c";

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

export function DashboardCharts({
  attendance,
  payroll,
  timeOff,
  inventory,
  maintenance,
  currency,
}: {
  attendance: { date: string; present: number; absent: number }[];
  payroll: { month: string; netCents: number }[];
  timeOff: { type: string; days: number }[];
  inventory: { date: string; qty: number }[];
  maintenance: { month: string; costCents: number }[];
  currency: string;
}) {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <ChartCard title={sq.dashboard.attendanceChart}>
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={attendance}>
            <CartesianGrid strokeDasharray="3 3" stroke={grid} vertical={false} />
            <XAxis dataKey="date" tick={{ fontSize: 11, fill: muted }} axisLine={false} tickLine={false} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: muted }} axisLine={false} tickLine={false} />
            <Tooltip content={<ChartTooltip />} />
            <Line type="monotone" dataKey="present" stroke={ink} strokeWidth={2} dot={false} name="Prezentë" />
            <Line type="monotone" dataKey="absent" stroke={brand} strokeWidth={2} dot={false} name="Mungojnë" />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>
      <ChartCard title={sq.dashboard.payrollChart}>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={payroll.map((p) => ({ ...p, value: p.netCents / 100 }))}>
            <CartesianGrid strokeDasharray="3 3" stroke={grid} vertical={false} />
            <XAxis dataKey="month" tick={{ fontSize: 11, fill: muted }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: muted }} axisLine={false} tickLine={false} />
            <Tooltip content={<ChartTooltip formatter={(v) => formatMoney(Math.round(v * 100), currency)} />} />
            <Bar dataKey="value" fill={brand} radius={[6, 6, 0, 0]} name="Neto" />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
      <ChartCard title={sq.dashboard.timeOffChart}>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={timeOff}>
            <CartesianGrid strokeDasharray="3 3" stroke={grid} vertical={false} />
            <XAxis dataKey="type" tick={{ fontSize: 11, fill: muted }} axisLine={false} tickLine={false} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: muted }} axisLine={false} tickLine={false} />
            <Tooltip content={<ChartTooltip />} />
            <Bar dataKey="days" fill={ink} radius={[6, 6, 0, 0]} name="Ditë" />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
      <ChartCard title={sq.dashboard.maintenanceChart}>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={maintenance.map((m) => ({ ...m, value: m.costCents / 100 }))}>
            <CartesianGrid strokeDasharray="3 3" stroke={grid} vertical={false} />
            <XAxis dataKey="month" tick={{ fontSize: 11, fill: muted }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: muted }} axisLine={false} tickLine={false} />
            <Tooltip content={<ChartTooltip formatter={(v) => formatMoney(Math.round(v * 100), currency)} />} />
            <Bar dataKey="value" fill={ink} radius={[6, 6, 0, 0]} name="Kosto" />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
      <ChartCard title={sq.dashboard.inventoryChart}>
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={inventory}>
            <CartesianGrid strokeDasharray="3 3" stroke={grid} vertical={false} />
            <XAxis dataKey="date" tick={{ fontSize: 11, fill: muted }} axisLine={false} tickLine={false} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: muted }} axisLine={false} tickLine={false} />
            <Tooltip content={<ChartTooltip />} />
            <Line type="monotone" dataKey="qty" stroke={brand} strokeWidth={2} dot={false} name="Lëvizje" />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
