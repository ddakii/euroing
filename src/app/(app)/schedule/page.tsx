import Link from "next/link";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { employeeVisibility } from "@/server/scope";
import { Action } from "@/components/work/action";
import { PageHeader } from "@/components/shared/page-header";
import { toCompanyDate } from "@/lib/timezone";
import { dayMs, isoDay, kinds, minuteLabel } from "@/lib/work";

export default async function Schedule({
  searchParams,
}: {
  searchParams: Promise<{ day?: string; department?: string }>;
}) {
  const user = await requireUser();
  const manager = user.role !== "EMPLOYEE";
  const { day, department } = await searchParams;
  const today = toCompanyDate(new Date(), user.timezone);
  const current = z.iso.date().safeParse(day).data ?? today;
  const first = new Date(current.slice(0, 7) + "-01");
  const shiftMonth = (n: number) => isoDay(new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + n, 1)));
  const end = new Date(shiftMonth(1));
  const days = Array.from({ length: (+end - +first) / dayMs }, (_, i) => isoDay(new Date(+first + i * dayMs)));
  const departments = manager
    ? await db.department.findMany({ where: { companyId: user.companyId }, orderBy: { name: "asc" } })
    : [];
  const dept = departments.find((d) => d.id === department);
  const staff = await db.employee.findMany({
    where: { ...employeeVisibility(user), departmentId: dept?.id },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      department: { select: { name: true } },
      shifts: { where: { date: { gte: first, lt: end }, kind: { not: "CANCELLED" } } },
      timeOffRequests: {
        where: { status: { in: ["APPROVED", "PENDING"] }, startDate: { lt: end }, endDate: { gte: first } },
        select: { startDate: true, endDate: true, status: true },
      },
    },
    orderBy: { lastName: "asc" },
  });
  const rows = days.map((date) => ({
    date,
    people: staff.map((person) => ({
      person,
      shift: person.shifts.find((s) => isoDay(s.date) === date),
      leaves: person.timeOffRequests.filter((l) => isoDay(l.startDate) <= date && isoDay(l.endDate) >= date),
    })),
  }));
  const active = rows.find((r) => r.date === current)!;
  const href = (date: string) => "?day=" + date + (dept ? "&department=" + dept.id : "");
  return (
    <>
      <PageHeader
        title="Planifikimi"
        description={"Turnet, disponueshmëria dhe lejet · " + user.timezone}
        actions={
          <Link href="/time-off" className="ek-link">
            Lejet
          </Link>
        }
      />
      <div className="ek-layout">
        <section className="ek-panel">
          <div className="ek-row">
            <h2>
              {new Intl.DateTimeFormat("sq-AL", { month: "long", year: "numeric", timeZone: "UTC" }).format(first)}
            </h2>
            <div className="ek-tabs">
              <Link aria-label="Muaji i kaluar" href={href(shiftMonth(-1))}>
                Mbrapa
              </Link>
              <Link href={href(today)}>Sot</Link>
              <Link aria-label="Muaji tjetër" href={href(shiftMonth(1))}>
                Tjetër
              </Link>
            </div>
          </div>
          {manager && (
            <form className="ek-row mt-4">
              <input type="hidden" name="day" value={current} />
              <select aria-label="Departamenti" name="department" defaultValue={dept?.id}>
                <option value="">Të gjitha departamentet</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <button className="ek-link">Filtro</button>
            </form>
          )}
          <div className="ek-month">
            {["Hën", "Mar", "Mër", "Enj", "Pre", "Sht", "Die"].map((d) => (
              <b key={d}>{d}</b>
            ))}
            {rows.map(({ date, people }, i) => {
              const counts = [
                people.filter((p) => p.shift?.kind === "SHIFT").length,
                people.filter((p) => p.leaves.length).length,
                people.filter((p) => p.shift?.kind === "UNAVAILABLE").length,
                people.filter((p) => p.shift?.kind === "AVAILABLE").length,
              ];
              return (
                <Link
                  scroll={false}
                  key={date}
                  href={href(date)}
                  style={i ? undefined : { gridColumnStart: 1 + ((first.getUTCDay() + 6) % 7) }}
                  aria-current={current === date ? "date" : undefined}
                  className={today === date ? "today" : ""}
                >
                  {i + 1}
                  <span>{counts.map((n, j) => (n ? <small key={j}>{n}</small> : <small key={j} hidden />))}</span>
                </Link>
              );
            })}
          </div>
          <p className="ek-key">
            <span>Turne</span>
            <span>Leje dhe kërkesa</span>
            <span>Mungesa</span>
            <span>Të lirë</span>
          </p>
        </section>
        <section className="ek-panel">
          <h2>{manager ? "Cakto turne" : "Disponueshmëria ime"}</h2>
          <Action url="/api/schedule" className="ek-form" key={current + dept?.id}>
            {manager ? (
              <label>
                Punonjësi ose departamenti
                <select name="target" required>
                  <option value="">Zgjidhni</option>
                  {dept && <option value={"dept:" + dept.id}>I gjithë departamenti · {dept.name}</option>}
                  {staff.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.firstName} {e.lastName}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <input type="hidden" name="target" value="self" />
            )}
            <label>
              Data
              <input name="date" type="date" defaultValue={current} required />
            </label>
            <label>
              Veprimi
              <select name="kind">
                {(manager ? (["SHIFT", "CANCELLED"] as const) : (["AVAILABLE", "UNAVAILABLE"] as const)).map((k) => (
                  <option key={k} value={k}>
                    {k === "CANCELLED" ? "Anulo turnin" : kinds[k]}
                  </option>
                ))}
              </select>
            </label>
            <div className={manager ? "grid grid-cols-2 gap-3" : "hidden"}>
              <label>
                Fillimi
                <input name="start" type="time" defaultValue="08:00" required />
              </label>
              <label>
                Fundi
                <input name="end" type="time" defaultValue="16:00" required />
              </label>
            </div>
            <label>
              Javë radhazi
              <input type="number" name="repeat" min="1" max="26" defaultValue="1" required />
            </label>
          </Action>
        </section>
      </div>
      <section className="ek-panel mt-5">
        <h2>
          {current} · {staff.length} punonjës
        </h2>
        {active.people.map(({ person: e, shift, leaves }) => (
          <div key={e.id} className="ek-line">
            <div>
              <strong>
                {e.firstName} {e.lastName}
              </strong>
              <p>{e.department?.name}</p>
            </div>
            <span>
              {shift?.kind === "SHIFT"
                ? minuteLabel(shift.startMinute) + " – " + minuteLabel(shift.endMinute)
                : shift
                  ? kinds[shift.kind]
                  : "Pa turn"}
            </span>
            {leaves.length > 0 && (
              <strong className="text-amber-800">
                {shift?.kind === "SHIFT" || leaves.length > 1 ? "Mbivendosje · " : ""}
                {leaves.some((l) => l.status === "APPROVED") ? "Në leje" : "Leje në pritje"}
              </strong>
            )}
          </div>
        ))}
      </section>
    </>
  );
}
