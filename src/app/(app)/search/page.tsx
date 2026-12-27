"use client";
import { workspaceFetch } from "@/lib/workspace-fetch";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { TableSkeleton } from "@/components/shared/loading-skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/status-badge";
import { sq } from "@/lib/i18n/sq";

type Results = {
  employees: { id: string; firstName: string; lastName: string; employeeNumber: string; position: string }[];
  vehicles: { id: string; vehicleNumber: string; licensePlate: string; make: string; model: string }[];
  inventory: { id: string; name: string; itemNumber: string; quantity: number }[];
  requests: { id: string; title: string; status: string; type: string }[];
  messages: { id: string; subject: string | null; lastMessageAt: string }[];
};

export default function SearchPage() {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <SearchResults />
    </Suspense>
  );
}

function SearchResults() {
  const params = useSearchParams();
  const q = params.get("q") ?? "";
  const [data, setData] = useState<Results | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (q.length < 2) {
        setData({ employees: [], vehicles: [], inventory: [], requests: [], messages: [] });
        setLoading(false);
        return;
      }
      setLoading(true);
      workspaceFetch(`/api/search?q=${encodeURIComponent(q)}`)
        .then((r) => r.json())
        .then((j) => {
          if (j.ok) setData(j.data);
        })
        .finally(() => setLoading(false));
    }, 120);
    return () => clearTimeout(timer);
  }, [q]);

  const empty =
    !data ||
    (data.employees.length === 0 &&
      data.vehicles.length === 0 &&
      data.inventory.length === 0 &&
      data.requests.length === 0 &&
      data.messages.length === 0);

  return (
    <div>
      <PageHeader title={sq.common.search} description={q ? `«${q}»` : undefined} />
      {loading ? (
        <TableSkeleton />
      ) : empty ? (
        <EmptyState title={sq.common.noResults} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {data.employees.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>{sq.nav.employees}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {data.employees.map((e) => (
                  <Link
                    key={e.id}
                    href={`/employees/${e.id}`}
                    className="block rounded-[12px] border border-[var(--border)] p-3 hover:bg-[var(--hover)]"
                  >
                    <p className="font-medium text-[var(--ink)]">
                      {e.firstName} {e.lastName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {e.employeeNumber} · {e.position}
                    </p>
                  </Link>
                ))}
              </CardContent>
            </Card>
          ) : null}
          {data.vehicles.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>{sq.nav.vehicles}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {data.vehicles.map((v) => (
                  <Link
                    key={v.id}
                    href={`/vehicles/${v.id}`}
                    className="block rounded-[12px] border border-[var(--border)] p-3 hover:bg-[var(--hover)]"
                  >
                    <p className="font-medium text-[var(--ink)]">
                      {v.vehicleNumber} · {v.make} {v.model}
                    </p>
                    <p className="text-xs text-slate-500">{v.licensePlate}</p>
                  </Link>
                ))}
              </CardContent>
            </Card>
          ) : null}
          {data.inventory.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>{sq.nav.inventory}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {data.inventory.map((i) => (
                  <Link
                    key={i.id}
                    href="/inventory"
                    className="block rounded-[12px] border border-[var(--border)] p-3 hover:bg-[var(--hover)]"
                  >
                    <p className="font-medium text-[var(--ink)]">{i.name}</p>
                    <p className="text-xs text-slate-500">
                      {i.itemNumber} · {i.quantity}
                    </p>
                  </Link>
                ))}
              </CardContent>
            </Card>
          ) : null}
          {data.requests.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>{sq.nav.requests}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {data.requests.map((r) => (
                  <Link
                    key={r.id}
                    href={`/requests/${r.id}`}
                    className="block rounded-[12px] border border-[var(--border)] p-3 hover:bg-[var(--hover)]"
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-medium text-[var(--ink)]">{r.title}</p>
                      <StatusBadge status={r.status} />
                    </div>
                  </Link>
                ))}
              </CardContent>
            </Card>
          ) : null}
          {data.messages.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>{sq.nav.messages}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {data.messages.map((m) => (
                  <Link
                    key={m.id}
                    href="/messages"
                    className="block rounded-[12px] border border-[var(--border)] p-3 hover:bg-[var(--hover)]"
                  >
                    <p className="font-medium text-[var(--ink)]">{m.subject || sq.messages.conversations}</p>
                  </Link>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </div>
      )}
    </div>
  );
}
