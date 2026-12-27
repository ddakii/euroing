"use client";
import { workspaceFetch } from "@/lib/workspace-fetch";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Pagination } from "@/components/work/pagination";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { TableSkeleton } from "@/components/shared/loading-skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { TableShell } from "@/components/ui/table-shell";
import { formatDate } from "@/lib/timezone";
import { sq } from "@/lib/i18n/sq";

type Row = {
  id: string;
  title: string;
  type: string;
  priority: string;
  status: string;
  createdAt: string;
  employee: { firstName: string; lastName: string };
};

const selectClass =
  "h-10 w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-sm";

export default function RequestsPage() {
  const [items, setItems] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({
    type: "OTHER",
    title: "",
    description: "",
    priority: "MEDIUM",
  });

  const [filter, setFilter] = useState("");
  const [paging, setPaging] = useState({ total: 0, page: 1, take: 100 });
  async function load(next = 1) {
    setLoading(true);
    const res = await workspaceFetch("/api/requests?status=" + filter + "&page=" + next + "&take=100");
    const json = await res.json();
    if (json.ok) setPaging({ total: json.data.total, page: json.data.page, take: json.data.take });
    if (json.ok) setItems(json.data.items);
    setLoading(false);
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const res = await workspaceFetch("/api/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    if (json.ok) {
      setShow(false);
      setForm({ type: "OTHER", title: "", description: "", priority: "MEDIUM" });
      void load();
    }
  }

  return (
    <div>
      <PageHeader
        title={sq.requests.title}
        actions={<Button onClick={() => setShow((v) => !v)}>{sq.requests.new}</Button>}
      />

      {show ? (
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
                  <option value="EQUIPMENT">{sq.requests.EQUIPMENT}</option>
                  <option value="INVENTORY">{sq.requests.INVENTORY}</option>
                  <option value="SCHEDULE">{sq.requests.SCHEDULE}</option>
                  <option value="TIME_OFF">{sq.requests.TIME_OFF}</option>
                  <option value="PAYMENT_QUESTION">{sq.requests.PAYMENT_QUESTION}</option>
                  <option value="MAINTENANCE">{sq.requests.MAINTENANCE}</option>
                  <option value="OTHER">{sq.requests.OTHER}</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Prioriteti</Label>
                <select
                  className={selectClass}
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value })}
                >
                  <option value="LOW">{sq.status.LOW}</option>
                  <option value="MEDIUM">{sq.status.MEDIUM}</option>
                  <option value="HIGH">{sq.status.HIGH}</option>
                  <option value="URGENT">{sq.status.URGENT}</option>
                </select>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Titulli</Label>
                <Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Përshkrimi</Label>
                <textarea
                  required
                  className="min-h-24 w-full rounded-[10px] border border-[var(--border)] px-3 py-2 text-sm"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <Button type="submit">{sq.common.save}</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <div className="ek-tabs mb-4">
        <button aria-current={!filter} onClick={() => setFilter("")}>
          Të gjitha
        </button>
        {(["OPEN", "IN_REVIEW", "APPROVED", "REJECTED", "COMPLETED", "CANCELLED"] as const).map((k) => (
          <button key={k} aria-current={filter === k} onClick={() => setFilter(k)}>
            {sq.status[k]}
          </button>
        ))}
      </div>
      <Pagination {...paging} onChange={load} />
      {loading ? (
        <TableSkeleton />
      ) : items.length === 0 ? (
        <EmptyState title={sq.requests.empty} />
      ) : (
        <TableShell>
          <table>
            <thead>
              <tr>
                <th>Titulli</th>
                <th>{sq.common.name}</th>
                <th>{sq.timeOff.type}</th>
                <th>{sq.common.date}</th>
                <th>{sq.common.status}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link href={`/requests/${r.id}`} className="font-medium text-[var(--ink)] hover:underline">
                      {r.title}
                    </Link>
                  </td>
                  <td>
                    {r.employee.firstName} {r.employee.lastName}
                  </td>
                  <td>{sq.requests[r.type as keyof typeof sq.requests] ?? r.type}</td>
                  <td>{formatDate(r.createdAt)}</td>
                  <td>
                    <StatusBadge status={r.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableShell>
      )}
    </div>
  );
}
