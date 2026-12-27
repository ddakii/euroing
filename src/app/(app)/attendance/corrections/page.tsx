import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { employeeVisibility } from "@/server/scope";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Action } from "@/components/work/action";
import { formatDateTime } from "@/lib/timezone";
export default async function Corrections() {
  const u = await requireUser();
  const rows = await db.attendanceCorrection.findMany({
    where: { employee: employeeVisibility(u) },
    include: { employee: { select: { firstName: true, lastName: true } } },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
  });
  return (
    <>
      <PageHeader
        title="Korrigjimet"
        description="Shkruani orën lokale të pajisjes. Kërkesat shfaqen në orën e kompanisë."
        actions={
          <Link className="ek-link" href="/attendance">
            ← Prezenca
          </Link>
        }
      />
      {u.employeeId && (
        <section className="ek-panel mb-5">
          <h2>Kërko korrigjim</h2>
          <Action url="/api/corrections" reset className="ek-form sm:grid-cols-2">
            <label>
              Hyrja
              <input type="datetime-local" name="start" required />
            </label>
            <label>
              Dalja
              <input type="datetime-local" name="end" required />
            </label>
            <label>
              Arsyeja
              <input name="reason" minLength={3} maxLength={600} required />
            </label>
          </Action>
        </section>
      )}
      <section className="ek-panel">
        <h2>Historiku · {u.timezone}</h2>
        {!rows.length && <p>Ende nuk ka kërkesa.</p>}
        {rows.map((r) => (
          <div className="ek-line" key={r.id}>
            <div>
              <b>
                {r.employee.firstName} {r.employee.lastName}
              </b>{" "}
              · {formatDateTime(r.clockIn, u.timezone)} – {formatDateTime(r.clockOut, u.timezone)}
              <p>{r.reason}</p>
            </div>
            {u.role !== "EMPLOYEE" && u.employeeId !== r.employeeId && r.status === "PENDING" ? (
              <Action url="/api/corrections" className="ek-row" label="Konfirmo">
                <input type="hidden" name="id" value={r.id} />
                <select aria-label="Vendimi" name="status" required>
                  <option value="">Vendimi</option>
                  <option value="APPROVED">Mirato</option>
                  <option value="REJECTED">Refuzo</option>
                </select>
              </Action>
            ) : (
              <StatusBadge status={r.status} />
            )}
          </div>
        ))}
      </section>
    </>
  );
}
