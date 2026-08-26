"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { TableSkeleton } from "@/components/shared/loading-skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { TableShell } from "@/components/ui/table-shell";
import { formatDate } from "@/lib/timezone";
import { sq } from "@/lib/i18n/sq";

type Doc = {
  id: string;
  title: string;
  category: string;
  ownerType: string;
  fileKey: string;
  createdAt: string;
  employee: { firstName: string; lastName: string } | null;
  vehicle: { vehicleNumber: string } | null;
};

const selectClass = "h-10 w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-sm";

export default function DocumentsPage() {
  const [items, setItems] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(true);
  const [canManage, setCanManage] = useState(false);
  const [show, setShow] = useState(false);
  const [q, setQ] = useState("");
  const [form, setForm] = useState({
    title: "",
    category: "",
    ownerType: "COMPANY",
    fileKey: "",
  });

  async function load() {
    setLoading(true);
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    const res = await fetch(`/api/documents?${params}`);
    const json = await res.json();
    if (json.ok) setItems(json.data.items);
    setLoading(false);
  }

  useEffect(() => {
    fetch("/api/me")
      .then((r) => r.json())
      .then((j) => setCanManage(j.ok && ["SUPER_ADMIN", "ADMIN"].includes(j.data.role)));
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/documents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    if (json.ok) {
      setShow(false);
      void load();
    }
  }

  return (
    <div>
      <PageHeader
        title={sq.nav.documents}
        actions={canManage ? <Button onClick={() => setShow((v) => !v)}>{sq.common.add}</Button> : null}
      />
      <form
        className="mb-4"
        onSubmit={(e) => {
          e.preventDefault();
          void load();
        }}
      >
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={sq.common.search} />
      </form>

      {show ? (
        <Card className="mb-6">
          <CardContent className="pt-5">
            <form onSubmit={create} className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Titulli</Label>
                <Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Kategoria</Label>
                <Input required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>{sq.timeOff.type}</Label>
                <select className={selectClass} value={form.ownerType} onChange={(e) => setForm({ ...form, ownerType: e.target.value })}>
                  <option value="COMPANY">Kompania</option>
                  <option value="EMPLOYEE">{sq.nav.employees}</option>
                  <option value="VEHICLE">{sq.nav.vehicles}</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Çelësi i skedarit</Label>
                <Input value={form.fileKey} onChange={(e) => setForm({ ...form, fileKey: e.target.value })} />
              </div>
              <Button type="submit">{sq.common.save}</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {loading ? (
        <TableSkeleton />
      ) : items.length === 0 ? (
        <EmptyState title={sq.empty.documents} />
      ) : (
        <TableShell>
          <table>
            <thead>
              <tr>
                <th>Titulli</th>
                <th>Kategoria</th>
                <th>{sq.timeOff.type}</th>
                <th>{sq.common.date}</th>
                <th>{sq.common.actions}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((d) => (
                <tr key={d.id}>
                  <td className="font-medium">{d.title}</td>
                  <td>{d.category}</td>
                  <td>
                    {d.ownerType}
                    {d.employee ? ` · ${d.employee.firstName} ${d.employee.lastName}` : ""}
                    {d.vehicle ? ` · ${d.vehicle.vehicleNumber}` : ""}
                  </td>
                  <td>{formatDate(d.createdAt)}</td>
                  <td>
                    {d.fileKey ? (
                      <a href={`/api/files/${d.fileKey}`} className="text-[var(--primary)] hover:underline">
                        {sq.common.view}
                      </a>
                    ) : (
                      "—"
                    )}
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
