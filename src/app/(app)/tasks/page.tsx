import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { employeeVisibility } from "@/server/scope";
import { Action } from "@/components/work/action";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { toCompanyDate } from "@/lib/timezone";
import { isoDay, stages } from "@/lib/work";

export default async function Tasks({ searchParams }: { searchParams: Promise<{ view?: string; project?: string }> }) {
  const u = await requireUser();
  const { view, project } = await searchParams;
  const list = view === "list";
  const today = toCompanyDate(new Date(), u.timezone);
  const scope = employeeVisibility(u);
  const [staff, all] = await Promise.all([
    db.employee.findMany({
      where: scope,
      select: { id: true, firstName: true, lastName: true },
      orderBy: { firstName: "asc" },
    }),
    db.workTask.findMany({
      where: { employee: scope },
      include: {
        employee: { select: { firstName: true, lastName: true } },
        comments: { orderBy: { createdAt: "asc" } },
      },
      orderBy: { due: "asc" },
    }),
  ]);
  const tasks = all.filter((t) => !project || project === t.project);
  const href = (p: string, v = view) =>
    "?project=" + encodeURIComponent(p) + "&view=" + (v === "list" ? "list" : "board");
  const done = tasks.filter((t) => t.stage === "DONE").length;
  return (
    <>
      <PageHeader
        title="Detyrat"
        description="Projektet, afatet dhe ecuria e punës."
        actions={
          <div className="ek-tabs">
            {["board", "list"].map((v) => (
              <Link key={v} aria-current={(v === "list") === list} href={href(project ?? "", v)}>
                {v === "list" ? "Listë" : "Tabelë"}
              </Link>
            ))}
          </div>
        }
      />
      {u.role !== "EMPLOYEE" && (
        <details className="ek-panel mb-4">
          <summary>＋ Detyrë e re</summary>
          <Action url="/api/tasks" reset className="ek-form sm:grid-cols-2 xl:grid-cols-3">
            <input type="hidden" name="action" value="create" />
            <label>
              Projekti
              <input name="project" maxLength={100} list="projects" defaultValue={project} required />
              <datalist id="projects">
                {[...new Set(all.map((t) => t.project))].map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </datalist>
            </label>
            <label>
              Titulli
              <input name="title" required maxLength={150} />
            </label>
            <label>
              Punonjësi
              <select name="employeeId" required>
                <option value="">Zgjidhni</option>
                {staff.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.firstName} {e.lastName}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Afati
              <input type="date" name="due" required />
            </label>
            <label>
              Prioriteti
              <select name="priority" defaultValue="MEDIUM">
                <option value="LOW">I ulët</option>
                <option value="MEDIUM">Mesatar</option>
                <option value="HIGH">I lartë</option>
                <option value="URGENT">Urgjent</option>
              </select>
            </label>
            <label>
              Përshkrimi
              <textarea name="detail" maxLength={4000} />
            </label>
          </Action>
        </details>
      )}
      <div className="ek-row mb-5">
        <div className="ek-tabs">
          <Link href={href("")} aria-current={!project}>
            Të gjitha
          </Link>
          {[...new Set(all.map((t) => t.project))].map((p) => (
            <Link key={p} href={href(p)} aria-current={project === p}>
              {p}
            </Link>
          ))}
        </div>
        <div className="flex items-center gap-3 text-sm">
          <progress value={done} max={tasks.length || 1} />
          {done} / {tasks.length} përfunduar
        </div>
      </div>
      <div className={list ? "space-y-3" : "ek-board"}>
        {(list ? ["all"] : Object.keys(stages)).map((s) => {
          const rows = tasks.filter((t) => list || t.stage === s);
          return (
            <section key={s}>
              {!list && (
                <h2>
                  {stages[s as keyof typeof stages]} · {rows.length}
                </h2>
              )}
              {!rows.length && <p className="py-6 text-sm text-[var(--muted)]">Nuk ka detyra.</p>}
              {rows.map((t) => (
                <article key={t.id} className="ek-panel mb-3">
                  <div className="ek-row">
                    <small>{t.project}</small>
                    <StatusBadge status={t.priority} />
                  </div>
                  <h3 className="my-2 font-bold">{t.title}</h3>
                  <p className="text-sm">
                    {t.employee.firstName} {t.employee.lastName} ·{" "}
                    <span className={isoDay(t.due) < today && t.stage !== "DONE" ? "text-red-700" : ""}>
                      {isoDay(t.due)}
                    </span>
                  </p>
                  <Action url="/api/tasks" className="ek-row my-4" label="Kalo">
                    <input type="hidden" name="action" value="move" />
                    <input type="hidden" name="id" value={t.id} />
                    <select aria-label="Gjendja" name="stage" defaultValue={t.stage}>
                      {Object.entries(stages).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </Action>
                  <details>
                    <summary>Detaje dhe komente ({t.comments.length})</summary>
                    <p className="my-3 text-sm whitespace-pre-wrap">{t.detail}</p>
                    {t.comments.map((c) => (
                      <div className="border-t border-[var(--border)] py-3 text-sm" key={c.id}>
                        <b>{c.author}</b> · {isoDay(c.createdAt)}
                        <p>{c.message}</p>
                        {c.attachmentId && (
                          <a className="ek-link" href={"/api/files/private/" + c.attachmentId}>
                            Shkarko skedarin
                          </a>
                        )}
                      </div>
                    ))}
                    <Action reset url="/api/tasks" className="ek-form" label="Komento">
                      <input type="hidden" name="id" value={t.id} />
                      <input type="hidden" name="action" value="comment" />
                      <label>
                        Koment
                        <textarea required name="message" maxLength={2000} />
                      </label>
                      <label>
                        PDF, PNG, JPG · 8 MB
                        <input name="file" type="file" accept="application/pdf,image/png,image/jpeg" />
                      </label>
                    </Action>
                  </details>
                </article>
              ))}
            </section>
          );
        })}
      </div>
    </>
  );
}
