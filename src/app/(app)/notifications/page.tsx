"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { TableSkeleton } from "@/components/shared/loading-skeleton";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/timezone";
import { sq } from "@/lib/i18n/sq";

type Row = {
  id: string;
  title: string;
  body: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
};

function dayKey(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export default function NotificationsPage() {
  const [items, setItems] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/notifications?take=100");
    const json = await res.json();
    if (json.ok) setItems(json.data.items);
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  async function mark(id?: string, all?: boolean) {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(all ? { all: true } : { id }),
    });
    void load();
  }

  const groups = useMemo(() => {
    const today = dayKey(new Date().toISOString());
    const y = new Date();
    y.setDate(y.getDate() - 1);
    const yesterday = dayKey(y.toISOString());
    const buckets: { label: string; items: Row[] }[] = [
      { label: sq.common.today, items: [] },
      { label: sq.common.yesterday, items: [] },
      { label: sq.common.earlier, items: [] },
    ];
    for (const n of items) {
      const key = dayKey(n.createdAt);
      if (key === today) buckets[0].items.push(n);
      else if (key === yesterday) buckets[1].items.push(n);
      else buckets[2].items.push(n);
    }
    return buckets.filter((b) => b.items.length > 0);
  }, [items]);

  return (
    <div>
      <PageHeader
        title={sq.nav.notifications}
        actions={
          <Button variant="outline" onClick={() => mark(undefined, true)}>
            {sq.common.markAllRead}
          </Button>
        }
      />
      {loading ? (
        <TableSkeleton />
      ) : items.length === 0 ? (
        <EmptyState title={sq.empty.notifications} description={sq.dashboard.caughtUp} />
      ) : (
        <div className="space-y-6">
          {groups.map((group) => (
            <section key={group.label}>
              <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">{group.label}</p>
              <div className="space-y-2">
                {group.items.map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-[var(--radius)] border bg-[var(--surface)] p-4 shadow-[var(--shadow)] ${
                      n.readAt ? "border-[var(--border)]" : "border-[color-mix(in_srgb,var(--primary)_28%,var(--border))]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        {n.link ? (
                          <Link href={n.link} className="font-medium text-[var(--ink)] hover:underline">
                            {n.title}
                          </Link>
                        ) : (
                          <p className="font-medium text-[var(--ink)]">{n.title}</p>
                        )}
                        <p className="mt-1 text-sm text-[var(--muted)]">{n.body}</p>
                        <p className="mt-1 text-[12px] text-[var(--muted)]">{formatDateTime(n.createdAt)}</p>
                      </div>
                      {!n.readAt ? (
                        <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[var(--primary)]" />
                      ) : null}
                    </div>
                    {!n.readAt ? (
                      <Button size="sm" variant="ghost" className="mt-2" onClick={() => mark(n.id)}>
                        {sq.common.markRead}
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
