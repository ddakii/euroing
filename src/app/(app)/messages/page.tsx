"use client";
import { workspaceFetch } from "@/lib/workspace-fetch";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { TableSkeleton } from "@/components/shared/loading-skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { formatDateTime } from "@/lib/timezone";
import { sq } from "@/lib/i18n/sq";

type Conversation = {
  id: string;
  subject: string | null;
  lastMessageAt: string;
  lastMessage: { body: string } | null;
  unread: boolean;
  participants: { userId: string; firstName: string; lastName: string }[];
};

type Message = {
  id: string;
  body: string;
  createdAt: string;
  senderId: string;
  senderName: string;
};

type Emp = { id: string; userId: string; firstName: string; lastName: string };

export default function MessagesPage() {
  const [items, setItems] = useState<Conversation[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [thread, setThread] = useState<Message[]>([]);
  const [subject, setSubject] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [body, setBody] = useState("");
  const [compose, setCompose] = useState(false);
  const [employees, setEmployees] = useState<Emp[]>([]);
  const [me, setMe] = useState<string>("");
  const [newMsg, setNewMsg] = useState({ participantId: "", subject: "", body: "" });

  async function loadList() {
    const res = await workspaceFetch("/api/messages");
    const json = await res.json();
    if (json.ok) setItems(json.data.items);
    setLoading(false);
  }

  async function openThread(id: string) {
    setActive(id);
    const res = await workspaceFetch(`/api/messages/${id}`);
    const json = await res.json();
    if (json.ok) {
      setThread(json.data.messages);
      setSubject(json.data.subject);
    }
  }

  useEffect(() => {
    workspaceFetch("/api/me")
      .then((r) => r.json())
      .then((j) => {
        if (j.ok) setMe(j.data.id);
      });
    workspaceFetch("/api/directory?contacts=1")
      .then((r) => r.json())
      .then((j) => {
        if (j.ok) setEmployees(j.data);
      });
    const timer = setTimeout(() => {
      void loadList();
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!active || !body.trim()) return;
    const res = await workspaceFetch(`/api/messages/${active}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body }),
    });
    const json = await res.json();
    if (json.ok) {
      setBody("");
      void openThread(active);
      void loadList();
    }
  }

  async function createConversation(e: React.FormEvent) {
    e.preventDefault();
    const emp = employees.find((x) => x.id === newMsg.participantId);
    if (!emp) return;
    const res = await workspaceFetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subject: newMsg.subject,
        participantIds: [emp.userId],
        body: newMsg.body,
      }),
    });
    const json = await res.json();
    if (json.ok) {
      setCompose(false);
      setNewMsg({ participantId: "", subject: "", body: "" });
      await loadList();
      void openThread(json.data.id);
    }
  }

  return (
    <div>
      <PageHeader
        title={sq.messages.title}
        actions={<Button onClick={() => setCompose((v) => !v)}>{sq.messages.compose}</Button>}
      />

      {compose ? (
        <Card className="mb-4">
          <CardContent className="space-y-3 pt-5">
            <form onSubmit={createConversation} className="space-y-3">
              <div className="space-y-1.5">
                <Label>{sq.common.name}</Label>
                <select
                  required
                  value={newMsg.participantId}
                  onChange={(e) => setNewMsg({ ...newMsg, participantId: e.target.value })}
                >
                  <option value="">{sq.common.search}</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.firstName} {e.lastName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Tema</Label>
                <Input value={newMsg.subject} onChange={(e) => setNewMsg({ ...newMsg, subject: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>{sq.messages.write}</Label>
                <textarea
                  required
                  className="min-h-20 w-full rounded-[10px] border border-[var(--border)] px-3 py-2 text-sm"
                  value={newMsg.body}
                  onChange={(e) => setNewMsg({ ...newMsg, body: e.target.value })}
                />
              </div>
              <Button type="submit">{sq.messages.send}</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {loading ? (
        <TableSkeleton />
      ) : !items.length ? (
        <EmptyState title={sq.messages.empty} description="Zgjidhni një koleg për të nisur një bisedë të re." />
      ) : (
        <div className="grid overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)] lg:grid-cols-[320px_1fr]">
          <div
            className={
              (active ? "hidden lg:block " : "") +
              "max-h-[65vh] overflow-y-auto border-b border-[var(--border)] lg:border-b-0 lg:border-r"
            }
          >
            {items.length === 0 ? (
              <EmptyState title={sq.messages.empty} />
            ) : (
              items.map((c) => {
                const other = c.participants.find((p) => p.userId !== me) ?? c.participants[0];
                return (
                  <button
                    key={c.id}
                    onClick={() => void openThread(c.id)}
                    className={`flex w-full items-start gap-3 border-b border-[var(--border)] px-4 py-3.5 text-left transition-colors ${active === c.id ? "bg-[var(--hover)]" : "hover:bg-[var(--soft)]"}`}
                  >
                    <Avatar firstName={other?.firstName ?? "E"} lastName={other?.lastName ?? "U"} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-medium text-[var(--ink)]">
                          {c.subject || (other ? other.firstName + " " + other.lastName : sq.messages.conversations)}
                        </p>
                        {c.unread ? <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--primary)]" /> : null}
                      </div>
                      <p className="truncate text-[12px] text-[var(--muted)]">{c.lastMessage?.body}</p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
          <div className={(active ? "flex" : "hidden lg:flex") + " min-w-0 h-[65vh] flex-col"}>
            {!active ? (
              <div className="flex flex-1 items-center justify-center p-6">
                <p className="text-[var(--muted)]">Zgjidhni një bisedë për të lexuar mesazhet.</p>
              </div>
            ) : (
              <>
                <div className="border-b border-[var(--border)] px-5 py-4">
                  <button className="ek-link lg:hidden" onClick={() => setActive(null)}>
                    ← Bisedat
                  </button>
                  <p className="font-semibold text-[var(--ink)]">{subject || sq.messages.conversations}</p>
                </div>
                <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
                  {thread.map((m) => (
                    <div key={m.id} className={`max-w-[78%] ${m.senderId === me ? "ml-auto" : ""}`}>
                      <div
                        className={`rounded-[14px] px-3.5 py-2.5 text-sm ${
                          m.senderId === me ? "bg-[var(--primary)] text-white" : "bg-[var(--soft)] text-[var(--text)]"
                        }`}
                      >
                        <p>{m.body}</p>
                        <p
                          className={`mt-1 text-[10px] ${m.senderId === me ? "text-white/70" : "text-[var(--muted)]"}`}
                        >
                          {m.senderName} · {formatDateTime(m.createdAt)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
                <form onSubmit={send} className="flex gap-2 border-t border-[var(--border)] p-4">
                  <Input value={body} onChange={(e) => setBody(e.target.value)} placeholder={sq.messages.write} />
                  <Button type="submit">{sq.messages.send}</Button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
