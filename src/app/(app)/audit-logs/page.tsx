"use client";
import { workspaceFetch } from "@/lib/workspace-fetch";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { TableSkeleton } from "@/components/shared/loading-skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TableShell } from "@/components/ui/table-shell";
import { formatDateTime } from "@/lib/timezone";
import { sq } from "@/lib/i18n/sq";

type Row = {
  id: string;
  action: string;
  entity: string;
  entityId: string;
  createdAt: string;
  user: { email: string; employee: { firstName: string; lastName: string } | null } | null;
};

export default function AuditLogsPage() {
  const [items, setItems] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");

  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  async function load(next = 1) {
    setLoading(true);
    const params = new URLSearchParams({ page: String(next) });
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (q) params.set("q", q);
    const res = await workspaceFetch(`/api/audit-logs?${params}`);
    const json = await res.json();
    if (json.ok) {
      setItems(json.data.items);
      setTotal(json.data.total);
    }
    setLoading(false);
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      void load(1);
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      <PageHeader title={sq.nav.audit} description={`${total} veprime`} />
      <form
        className="mb-4 flex flex-wrap gap-3 [&>input]:flex-1 [&>input]:min-w-40"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          void load(1);
        }}
      >
        <Input aria-label="Nga" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input type="date" aria-label="Deri" value={to} onChange={(e) => setTo(e.target.value)} />
        <Button type="submit">Filtro</Button>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={sq.common.search} />
      </form>
      {loading ? (
        <TableSkeleton />
      ) : items.length === 0 ? (
        <EmptyState title={sq.empty.audit} />
      ) : (
        <>
          <TableShell>
            <table>
              <thead>
                <tr>
                  <th>{sq.common.date}</th>
                  <th>{sq.common.name}</th>
                  <th>{sq.common.actions}</th>
                  <th>Entiteti</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => (
                  <tr key={r.id}>
                    <td>{formatDateTime(r.createdAt)}</td>
                    <td>
                      {r.user?.employee
                        ? `${r.user.employee.firstName} ${r.user.employee.lastName}`
                        : (r.user?.email ?? "—")}
                    </td>
                    <td>{r.action}</td>
                    <td>
                      {r.entity} · {r.entityId.slice(0, 8)}
                    </td>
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
