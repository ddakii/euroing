"use client";
import { workspaceFetch } from "@/lib/workspace-fetch";

import { useEffect, useState } from "react";
import { Pagination } from "@/components/work/pagination";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { TableSkeleton } from "@/components/shared/loading-skeleton";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { KpiCard } from "@/components/ui/kpi-card";
import { TableShell, StockBar } from "@/components/ui/table-shell";
import { parseMoneyToCents } from "@/lib/money";
import { AlertTriangle, Boxes, PackageMinus, PackageCheck } from "lucide-react";
import { sq } from "@/lib/i18n/sq";

type Item = {
  id: string;
  itemNumber: string;
  name: string;
  category: string;
  quantity: number;
  minimumQuantity: number;
  unit: string;
  location: string | null;
  costCents: number;
  status: string;
  lowStock: boolean;
};

type Emp = { id: string; firstName: string; lastName: string };

const selectClass =
  "h-10 w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-sm";

export default function InventoryPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [canManage, setCanManage] = useState(false);
  const [employees, setEmployees] = useState<Emp[]>([]);
  const [assigned, setAssigned] = useState(0);
  const [q, setQ] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [actionFor, setActionFor] = useState<Item | null>(null);
  const [txn, setTxn] = useState({ type: "STOCK_IN", quantity: "1", reason: "", employeeId: "" });
  const [form, setForm] = useState({
    name: "",
    category: "",
    quantity: "0",
    minimumQuantity: "0",
    unit: "copë",
    location: "",
    supplier: "",
    cost: "",
  });

  const [paging, setPaging] = useState({ total: 0, page: 1, take: 100 });
  async function load(next = 1) {
    setLoading(true);
    const params = new URLSearchParams({ page: String(next), take: "100" });
    if (q) params.set("q", q);
    params.set("take", "100");
    const res = await workspaceFetch(`/api/inventory?${params}`);
    const json = await res.json();
    if (json.ok) setPaging({ total: json.data.total, page: json.data.page, take: json.data.take });
    if (json.ok) {
      setItems(json.data.items);
      setAssigned(json.data.assigned);
    }
    setLoading(false);
  }

  useEffect(() => {
    workspaceFetch("/api/me")
      .then((r) => r.json())
      .then((j) => {
        const manage = j.ok && ["SUPER_ADMIN", "ADMIN", "MANAGER"].includes(j.data.role);
        setCanManage(manage);
        if (manage) {
          workspaceFetch("/api/employees?take=100")
            .then((r) => r.json())
            .then((e) => {
              if (e.ok) setEmployees(e.data.items);
            });
        }
      });
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const res = await workspaceFetch("/api/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        quantity: Number(form.quantity),
        minimumQuantity: Number(form.minimumQuantity),
        costCents: parseMoneyToCents(form.cost),
      }),
    });
    const json = await res.json();
    if (json.ok) {
      setShowAdd(false);
      void load();
    }
  }

  async function submitTxn(e: React.FormEvent) {
    e.preventDefault();
    if (!actionFor) return;
    const result = await workspaceFetch(`/api/inventory/${actionFor.id}/transactions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: txn.type,
        quantity: Number(txn.quantity),
        reason: txn.reason,
        employeeId: txn.employeeId || undefined,
      }),
    });
    if (!result.ok) return;
    setActionFor(null);
    void load();
  }

  return (
    <div>
      <PageHeader
        title={sq.inventory.title}
        actions={canManage ? <Button onClick={() => setShowAdd((v) => !v)}>{sq.inventory.add}</Button> : null}
      />
      {(() => {
        const low = items.filter((i) => i.lowStock || i.quantity <= i.minimumQuantity).length;
        const out = items.filter((i) => i.quantity === 0).length;
        return (
          <div className="ek-metrics">
            <KpiCard icon={Boxes} label={sq.inventory.totalItems} value={items.length} />
            <KpiCard
              icon={AlertTriangle}
              label={sq.dashboard.lowStock}
              value={low}
              tone={low ? "warning" : "default"}
            />
            <KpiCard
              icon={PackageMinus}
              label={sq.inventory.outOfStock}
              value={out}
              tone={out ? "danger" : "default"}
            />
            <KpiCard icon={PackageCheck} label={sq.inventory.assignedEquipment} value={assigned} />
          </div>
        );
      })()}
      <form
        className="mb-4"
        onSubmit={(e) => {
          e.preventDefault();
          void load();
        }}
      >
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={sq.common.search} />
      </form>

      {showAdd ? (
        <Card className="mb-6">
          <CardContent className="pt-5">
            <form onSubmit={create} className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>{sq.common.name}</Label>
                <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Kategoria</Label>
                <Input
                  required
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{sq.inventory.quantity}</Label>
                <Input
                  type="number"
                  value={form.quantity}
                  onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{sq.inventory.minimum}</Label>
                <Input
                  type="number"
                  value={form.minimumQuantity}
                  onChange={(e) => setForm({ ...form, minimumQuantity: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{sq.inventory.unit}</Label>
                <Input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>{sq.inventory.cost}</Label>
                <Input value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} />
              </div>
              <Button type="submit">{sq.common.save}</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {actionFor ? (
        <Card className="mb-6">
          <CardContent className="pt-5">
            <p className="mb-3 text-sm font-medium text-navy">
              {actionFor.name} · {actionFor.quantity} {actionFor.unit}
            </p>
            <form onSubmit={submitTxn} className="grid gap-3 sm:grid-cols-2">
              <select
                className={selectClass}
                value={txn.type}
                onChange={(e) => setTxn({ ...txn, type: e.target.value })}
              >
                <option value="STOCK_IN">{sq.inventory.stockIn}</option>
                <option value="STOCK_OUT">{sq.inventory.stockOut}</option>
                <option value="ASSIGN">{sq.inventory.assign}</option>
                <option value="RETURN">{sq.inventory.return}</option>
              </select>
              <Input
                type="number"
                required
                value={txn.quantity}
                onChange={(e) => setTxn({ ...txn, quantity: e.target.value })}
              />
              <Input
                required
                placeholder={sq.timeOff.reason}
                value={txn.reason}
                onChange={(e) => setTxn({ ...txn, reason: e.target.value })}
              />
              {(txn.type === "ASSIGN" || txn.type === "RETURN") && (
                <select
                  className={selectClass}
                  value={txn.employeeId}
                  onChange={(e) => setTxn({ ...txn, employeeId: e.target.value })}
                >
                  <option value="">{sq.nav.employees}</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.firstName} {e.lastName}
                    </option>
                  ))}
                </select>
              )}
              <div className="flex gap-2">
                <Button type="submit">{sq.common.save}</Button>
                <Button type="button" variant="outline" onClick={() => setActionFor(null)}>
                  {sq.common.cancel}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Pagination {...paging} onChange={load} />
      {loading ? (
        <TableSkeleton />
      ) : items.length === 0 ? (
        <EmptyState title={sq.inventory.empty} />
      ) : (
        <TableShell>
          <table>
            <thead>
              <tr>
                <th>{sq.common.name}</th>
                <th>{sq.timeOff.type}</th>
                <th>{sq.inventory.quantity}</th>
                <th>{sq.inventory.minimum}</th>
                <th>{sq.inventory.location}</th>
                <th>{sq.common.status}</th>
                {canManage ? <th>{sq.common.actions}</th> : null}
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id}>
                  <td>
                    <p className="font-medium">{i.name}</p>
                    <p className="text-[12px] text-[var(--muted)]">{i.itemNumber}</p>
                  </td>
                  <td>{i.category}</td>
                  <td>
                    <div className="flex items-center gap-3">
                      <span>
                        {i.quantity} {i.unit}
                      </span>
                      <StockBar value={i.quantity} max={Math.max(i.minimumQuantity, i.quantity, 1)} />
                    </div>
                  </td>
                  <td>{i.minimumQuantity}</td>
                  <td>{i.location ?? "—"}</td>
                  <td>{i.lowStock ? <StatusBadge status="LOW_STOCK" /> : <StatusBadge status={i.status} />}</td>
                  {canManage ? (
                    <td>
                      <div className="flex gap-2">
                        <button className="text-brand hover:underline" onClick={() => setActionFor(i)}>
                          {sq.common.actions}
                        </button>
                        <ConfirmDialog
                          title={sq.common.delete}
                          description={i.name}
                          danger
                          onConfirm={async () => {
                            await workspaceFetch(`/api/inventory/${i.id}`, { method: "DELETE" });
                            void load();
                          }}
                        >
                          {(open) => (
                            <button onClick={open} className="text-red-700 hover:underline">
                              {sq.common.delete}
                            </button>
                          )}
                        </ConfirmDialog>
                      </div>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </TableShell>
      )}
    </div>
  );
}
