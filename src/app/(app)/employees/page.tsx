"use client";
import { workspaceFetch } from "@/lib/workspace-fetch";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar } from "@/components/ui/avatar";
import { TableShell } from "@/components/ui/table-shell";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { TableSkeleton } from "@/components/shared/loading-skeleton";
import { formatDate } from "@/lib/timezone";
import { sq } from "@/lib/i18n/sq";

type EmployeeRow = {
  editable: boolean;
  self: boolean;
  id: string;
  employeeNumber: string;
  firstName: string;
  lastName: string;
  position: string;
  phone: string | null;
  status: string;
  hireDate: string;
  department: { id?: string; name: string } | null;
  manager: { firstName: string; lastName: string } | null;
  user: { email: string; isActive: boolean };
};

type Dept = { id: string; name: string };

export default function EmployeesPage() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [items, setItems] = useState<EmployeeRow[]>([]);
  const [departments, setDepartments] = useState<Dept[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [canManage, setCanManage] = useState(false);

  const [selected, select] = useState<string[]>([]);
  async function save(e: React.FormEvent<HTMLFormElement>, bulk: boolean) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries([...new FormData(form)].filter(([, v]) => v !== ""));
    const res = await workspaceFetch(bulk ? "/api/employees" : "/api/departments", {
      method: bulk ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...data, ids: selected }),
    });
    const j = await res.json();
    if (!j.ok) return toast.error(j.error.message);

    form.reset();
    const list = await (await workspaceFetch("/api/departments")).json();
    if (list.ok) setDepartments(list.data);
    void load();
  }
  async function load(nextPage = page) {
    setLoading(true);
    select([]);
    const params = new URLSearchParams({ page: String(nextPage) });
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    if (departmentId) params.set("departmentId", departmentId);
    const res = await workspaceFetch(`/api/employees?${params}`);
    const json = await res.json();
    if (json.ok) {
      setItems(json.data.items);
      setTotal(json.data.total);
    }
    setLoading(false);
  }

  useEffect(() => {
    workspaceFetch("/api/me")
      .then((r) => r.json())
      .then((j) => setCanManage(j.ok && ["SUPER_ADMIN", "ADMIN"].includes(j.data.role)));
    workspaceFetch("/api/departments")
      .then((r) => r.json())
      .then((j) => {
        if (j.ok) setDepartments(j.data);
      });
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load(1);
      setPage(1);
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, departmentId]);

  return (
    <div>
      <PageHeader
        title={sq.employees.title}
        description={`${total} ${sq.nav.employees.toLowerCase()}`}
        actions={
          canManage ? (
            <Button asChild>
              <Link href="/employees/new">{sq.employees.add}</Link>
            </Button>
          ) : null
        }
      />
      <div className="mb-5 flex flex-col gap-3 sm:flex-row">
        <form
          className="flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            void load(1);
            setPage(1);
          }}
        >
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={sq.common.search} />
        </form>
        <select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
          <option value="">{sq.common.department}</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">{sq.common.status}</option>
          <option value="ACTIVE">{sq.status.ACTIVE}</option>
          <option value="ON_LEAVE">{sq.status.ON_LEAVE}</option>
          <option value="TERMINATED">Të larguar</option>
          <option value="INACTIVE">{sq.status.INACTIVE}</option>
        </select>
      </div>
      {canManage && (
        <details className="ek-panel mb-5" open={selected.length > 0 || undefined}>
          <summary>Departamentet dhe pozicionet · {selected.length} të zgjedhur</summary>
          {selected.length ? (
            <form className="ek-form sm:grid-cols-3" onSubmit={(e) => save(e, true)}>
              <label>
                Departamenti
                <select name="departmentId">
                  <option value="">Pa ndryshim</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Pozicioni i ri
                <input name="position" maxLength={120} />
              </label>
              <button className="ek-button">Përditëso {selected.length} punonjës</button>
            </form>
          ) : (
            <form className="ek-form sm:grid-cols-3" onSubmit={(e) => save(e, false)}>
              <label>
                Departamenti
                <select name="id">
                  <option value="">Krijo departament</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Emri
                <input name="name" maxLength={90} required />
              </label>
              <button className="ek-button">Ruaj</button>
            </form>
          )}
        </details>
      )}
      {loading ? (
        <TableSkeleton />
      ) : items.length === 0 ? (
        <EmptyState title={sq.employees.empty} />
      ) : (
        <>
          <TableShell>
            <table>
              <thead>
                <tr>
                  <th>{sq.nav.employees.slice(0, -2)}</th>
                  <th>{sq.common.position}</th>
                  <th>{sq.common.department}</th>
                  <th>{sq.common.manager}</th>
                  <th>{sq.common.status}</th>
                  <th>{sq.employees.hireDate}</th>
                  <th>{sq.common.actions}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        {e.editable && (
                          <input
                            type="checkbox"
                            aria-label={"Zgjidh " + e.firstName + " " + e.lastName}
                            checked={selected.includes(e.id)}
                            onChange={(event) =>
                              select(event.target.checked ? [...selected, e.id] : selected.filter((id) => id !== e.id))
                            }
                          />
                        )}
                        <Avatar firstName={e.firstName} lastName={e.lastName} size="sm" />
                        <div>
                          <Link href={`/employees/${e.id}`} className="font-medium text-[var(--ink)] hover:underline">
                            {e.firstName} {e.lastName}
                          </Link>
                          <div className="text-[12px] text-[var(--muted)]">
                            {e.employeeNumber} · {e.user.email}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>{e.position}</td>
                    <td>{e.department?.name ?? "—"}</td>
                    <td>{e.manager ? `${e.manager.firstName} ${e.manager.lastName}` : "—"}</td>
                    <td>
                      <StatusBadge status={e.status} />
                    </td>
                    <td>{formatDate(e.hireDate)}</td>
                    <td>
                      <div className="flex gap-3">
                        <Link href={`/employees/${e.id}`} className="text-sm font-medium text-[var(--primary)]">
                          {sq.common.view}
                        </Link>
                        {e.editable && !e.self && e.user.isActive ? (
                          <ConfirmDialog
                            title={sq.employees.deactivate}
                            description={sq.employees.deactivateConfirm}
                            danger
                            onConfirm={async () => {
                              await workspaceFetch(`/api/employees/${e.id}`, {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ isActive: false, status: "INACTIVE" }),
                              });
                              void load(page);
                            }}
                          >
                            {(open) => (
                              <button onClick={open} className="text-sm text-[var(--danger)]">
                                {sq.employees.deactivate}
                              </button>
                            )}
                          </ConfirmDialog>
                        ) : null}
                      </div>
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
                const next = page - 1;
                setPage(next);
                void load(next);
              }}
            >
              {sq.common.previous}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page * 20 >= total}
              onClick={() => {
                const next = page + 1;
                setPage(next);
                void load(next);
              }}
            >
              {sq.common.next}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
