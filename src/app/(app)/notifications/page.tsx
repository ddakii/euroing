"use client";
import { workspaceFetch } from "@/lib/workspace-fetch";

import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Pagination } from "@/components/work/pagination";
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

  const router = useRouter();
  const [muted, setMuted] = useState<string[]>([]);
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);
  const [publish, setPublish] = useState(false);
  const [unread, setUnread] = useState(false);
  useEffect(() => {
    workspaceFetch("/api/me")
      .then((r) => r.json())
      .then((j) => {
        if (j.ok && j.data.role !== "EMPLOYEE") {
          setPublish(true);
          workspaceFetch("/api/departments")
            .then((r) => r.json())
            .then((j) => j.ok && setDepartments(j.data));
        }
      });
  }, []);
  const [paging, setPaging] = useState({ total: 0, page: 1, take: 100 });
  const requestId = useRef(0);
  const load = useCallback(
    async (next = 1) => {
      const request = ++requestId.current;
      setLoading(true);
      const res = await workspaceFetch(`/api/notifications?take=30&page=${next}&unread=${unread ? 1 : 0}`);
      const json = await res.json();
      if (request !== requestId.current) return;
      if (json.ok) setPaging({ total: json.data.total, page: json.data.page, take: json.data.take });
      if (json.ok) {
        setItems(json.data.items);
        setMuted(json.data.mutedNotifications);
      }
      setLoading(false);
    },
    [unread],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  async function mark(id?: string, all?: boolean) {
    await workspaceFetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(all ? { all: true } : { id }),
    });
    void load(all || (unread && items.length === 1) ? 1 : paging.page);
    router.refresh();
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
      if (unread && n.readAt) continue;
      const key = dayKey(n.createdAt);
      if (key === today) buckets[0].items.push(n);
      else if (key === yesterday) buckets[1].items.push(n);
      else buckets[2].items.push(n);
    }
    return buckets.filter((b) => b.items.length > 0);
  }, [items, unread]);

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
      <div className="mb-5 grid items-start gap-4 sm:grid-cols-2">
        {publish && (
          <details className="ek-panel">
            <summary>＋ Publiko njoftim</summary>
            <form
              className="ek-form"
              onSubmit={async (e) => {
                e.preventDefault();
                const f = e.currentTarget;
                const data = Object.fromEntries(new FormData(f));
                const j = await (
                  await workspaceFetch("/api/announcements", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ ...data, audience: data.departmentId ? "DEPARTMENT" : "EVERYONE" }),
                  })
                ).json();
                if (!j.ok) return toast.error(j.error.message);
                f.reset();
                router.refresh();
              }}
            >
              <label>
                Titulli
                <input name="title" required maxLength={150} />
              </label>
              <label>
                Mesazhi
                <textarea name="message" required maxLength={3000} />
              </label>
              <label>
                Audienca
                <select name="departmentId">
                  <option value="">E gjithë kompania</option>
                  {departments.map((d) => (
                    <option value={d.id} key={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Prioriteti
                <select name="priority">
                  <option value="MEDIUM">Mesatar</option>
                  <option value="HIGH">I lartë</option>
                  <option value="URGENT">Urgjent</option>
                </select>
              </label>
              <button className="ek-button">Publiko</button>
            </form>
          </details>
        )}
        <details className="ek-panel">
          <summary>Preferencat e njoftimeve</summary>
          <p className="mt-3 text-sm">Merr njoftime për</p>
          {Object.entries({
            ANNOUNCEMENT: "Njoftimet e kompanisë",
            REQUEST_UPDATE: "Detyrat, prezencën dhe kërkesat",
            NEW_MESSAGE: "Mesazhet",
            VACATION_APPROVAL: "Lejet",
            PAYMENT_ADDED: "Pagesat",
            ...(publish
              ? {
                  INVENTORY_LOW_STOCK: "Stokun e ulët",
                  VEHICLE_REGISTRATION: "Regjistrimin e automjeteve",
                  VEHICLE_INSURANCE: "Sigurimin e automjeteve",
                  VEHICLE_INSPECTION: "Kontrollin teknik",
                  MAINTENANCE_REMINDER: "Mirëmbajtjen",
                }
              : {}),
          }).map(([key, label]) => (
            <label key={key} className="mt-3 flex gap-3 text-sm">
              <input
                type="checkbox"
                checked={!muted.includes(key)}
                onChange={async (e) => {
                  const next = e.target.checked ? muted.filter((k) => k !== key) : [...muted, key];
                  const r = await workspaceFetch("/api/notifications", {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ mutedNotifications: next }),
                  });
                  if (r.ok) {
                    setMuted(next);
                  } else toast.error("Nuk u ruajt.");
                }}
              />
              {label}
            </label>
          ))}
        </details>
      </div>
      <div className="ek-tabs mb-5">
        <button aria-current={!unread} onClick={() => setUnread(false)}>
          Të gjitha
        </button>
        <button aria-current={unread} onClick={() => setUnread(true)}>
          Të palexuara
        </button>
      </div>
      <Pagination {...paging} onChange={load} />
      {loading ? (
        <TableSkeleton />
      ) : groups.length === 0 ? (
        <EmptyState title={sq.empty.notifications} description={sq.dashboard.caughtUp} />
      ) : (
        <div className="space-y-6">
          {groups.map((group) => (
            <section key={group.label}>
              <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
                {group.label}
              </p>
              <div className="space-y-2">
                {group.items.map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-[var(--radius)] border bg-[var(--surface)] p-4 shadow-[var(--shadow)] ${
                      n.readAt
                        ? "border-[var(--border)]"
                        : "border-[color-mix(in_srgb,var(--primary)_28%,var(--border))]"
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
                      {!n.readAt ? <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[var(--primary)]" /> : null}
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
