"use client";
import { workspaceFetch } from "@/lib/workspace-fetch";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { TableSkeleton } from "@/components/shared/loading-skeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime } from "@/lib/timezone";
import { sq } from "@/lib/i18n/sq";

type Event = {
  id: string;
  action: string;
  note: string | null;
  createdAt: string;
  actor: { email: string; employee: { firstName: string; lastName: string } | null } | null;
};

type RequestDetail = {
  canReview: boolean;
  id: string;
  title: string;
  description: string;
  type: string;
  priority: string;
  status: string;
  reviewNote: string | null;
  createdAt: string;
  employee: { firstName: string; lastName: string };
  events: Event[];
};

export default function RequestDetailPage() {
  const params = useParams<{ id: string }>();
  const [item, setItem] = useState<RequestDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [canApprove, setCanApprove] = useState(false);
  const [note, setNote] = useState("");

  async function load() {
    setLoading(true);
    const res = await workspaceFetch(`/api/requests/${params.id}`);
    const json = await res.json();
    if (json.ok) setItem(json.data);
    setLoading(false);
  }

  useEffect(() => {
    workspaceFetch("/api/me")
      .then((r) => r.json())
      .then((j) => setCanApprove(j.ok && ["SUPER_ADMIN", "ADMIN", "MANAGER"].includes(j.data.role)));
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  async function setStatus(status: string) {
    await workspaceFetch(`/api/requests/${params.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, reviewNote: note }),
    });
    void load();
  }

  if (loading) return <TableSkeleton />;
  if (!item) return <EmptyState title={sq.requests.empty} />;

  return (
    <div className="space-y-4">
      <PageHeader
        title={item.title}
        description={`${item.employee.firstName} ${item.employee.lastName} · ${formatDateTime(item.createdAt)}`}
      />
      <div className="flex flex-wrap gap-2">
        <StatusBadge status={item.status} />
        <StatusBadge status={item.priority} />
        <span className="text-sm text-slate-500">
          {sq.requests[item.type as keyof typeof sq.requests] ?? item.type}
        </span>
      </div>
      <Card>
        <CardContent className="pt-5 text-sm text-slate-700 whitespace-pre-wrap">{item.description}</CardContent>
      </Card>

      {canApprove && item.canReview ? (
        <Card>
          <CardHeader>
            <CardTitle>{sq.common.actions}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <textarea
              className="min-h-20 w-full rounded-[10px] border border-[var(--border)] px-3 py-2 text-sm"
              placeholder={sq.common.notes}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setStatus("IN_REVIEW")}>
                {sq.status.IN_REVIEW}
              </Button>
              <Button onClick={() => setStatus("APPROVED")}>{sq.status.APPROVED}</Button>
              <Button variant="danger" onClick={() => setStatus("REJECTED")}>
                {sq.status.REJECTED}
              </Button>
              <Button variant="secondary" onClick={() => setStatus("COMPLETED")}>
                {sq.status.COMPLETED}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>{sq.requests.timeline}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {item.events.length === 0 ? (
            <p className="text-sm text-slate-500">{sq.common.empty}</p>
          ) : (
            item.events.map((ev) => (
              <div key={ev.id} className="border-l-2 border-[var(--primary)] pl-3">
                <p className="text-sm font-medium text-[var(--ink)]">{ev.note ?? ev.action}</p>
                <p className="text-xs text-[var(--muted)]">
                  {ev.actor?.employee
                    ? `${ev.actor.employee.firstName} ${ev.actor.employee.lastName}`
                    : (ev.actor?.email ?? "—")}{" "}
                  · {formatDateTime(ev.createdAt)}
                </p>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
