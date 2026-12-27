"use client";
import { workspaceFetch } from "@/lib/workspace-fetch";

import { useEffect, useState } from "react";
import { Pagination } from "@/components/work/pagination";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { TableSkeleton } from "@/components/shared/loading-skeleton";
import { Input } from "@/components/ui/input";
import { TableShell } from "@/components/ui/table-shell";
import { formatDateTime } from "@/lib/timezone";
import { sq } from "@/lib/i18n/sq";

type UserRow = {
  editable: boolean;
  id: string;
  email: string;
  role: "SUPER_ADMIN" | "ADMIN" | "MANAGER" | "EMPLOYEE";
  isActive: boolean;
  lastLoginAt: string | null;
  employee: { firstName: string; lastName: string; employeeNumber: string } | null;
};

const selectClass = "h-9 rounded-[10px] border border-[var(--border)] bg-[var(--surface-elevated)] px-2 text-sm";

export default function UsersPage() {
  const [items, setItems] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [superAdmin, setSuperAdmin] = useState(false);
  const [q, setQ] = useState("");

  const [paging, setPaging] = useState({ total: 0, page: 1, take: 100 });
  async function load(next = 1) {
    setLoading(true);
    const params = new URLSearchParams({ page: String(next), take: "100" });
    if (q) params.set("q", q);
    const res = await workspaceFetch(`/api/users?${params}`);
    const json = await res.json();
    if (json.ok) setPaging({ total: json.data.total, page: json.data.page, take: json.data.take });
    if (json.ok) {
      setItems(json.data.items);
      setSuperAdmin(json.data.superAdmin);
    }
    setLoading(false);
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function patch(id: string, data: { role?: UserRow["role"]; isActive?: boolean }) {
    await workspaceFetch("/api/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...data }),
    });
    void load();
  }

  return (
    <div>
      <PageHeader title={sq.nav.users} />
      <form
        className="mb-4"
        onSubmit={(e) => {
          e.preventDefault();
          void load();
        }}
      >
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={sq.common.search} />
      </form>
      <Pagination {...paging} onChange={load} />
      {loading ? (
        <TableSkeleton />
      ) : items.length === 0 ? (
        <EmptyState title={sq.common.empty} />
      ) : (
        <TableShell>
          <table>
            <thead>
              <tr>
                <th>{sq.common.name}</th>
                <th>{sq.common.email}</th>
                <th>Roli</th>
                <th>{sq.common.status}</th>
                <th>Hyrja e fundit</th>
              </tr>
            </thead>
            <tbody>
              {items.map((u) => (
                <tr key={u.id}>
                  <td>
                    {u.employee ? `${u.employee.firstName} ${u.employee.lastName}` : "—"}
                    {u.employee ? <div className="text-xs text-[var(--muted)]">{u.employee.employeeNumber}</div> : null}
                  </td>
                  <td className="break-all">{u.email}</td>
                  <td>
                    <select
                      className={selectClass}
                      aria-label={"Roli · " + u.email}
                      disabled={!u.editable}
                      value={u.role}
                      onChange={(e) => patch(u.id, { role: e.target.value as UserRow["role"] })}
                    >
                      <option value="EMPLOYEE">{sq.roles.EMPLOYEE}</option>
                      <option value="MANAGER">{sq.roles.MANAGER}</option>
                      <option value="ADMIN">{sq.roles.ADMIN}</option>
                      {(superAdmin || u.role === "SUPER_ADMIN") && (
                        <option value="SUPER_ADMIN">{sq.roles.SUPER_ADMIN}</option>
                      )}
                    </select>
                  </td>
                  <td>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={u.isActive ? "ACTIVE" : "INACTIVE"} />
                      <button
                        className="text-xs text-[var(--primary)] hover:underline"
                        disabled={!u.editable}
                        hidden={!u.editable}
                        onClick={() => patch(u.id, { isActive: !u.isActive })}
                      >
                        {u.isActive ? sq.employees.deactivate : sq.common.active}
                      </button>
                    </div>
                  </td>
                  <td>{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableShell>
      )}
    </div>
  );
}
