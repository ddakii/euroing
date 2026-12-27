import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { paymentVisibility } from "@/server/scope";
import { formatMoney } from "@/lib/money";
import { StatusBadge } from "@/components/shared/status-badge";
import { Print } from "@/components/work/print";
import { isoDay } from "@/lib/work";
export default async function Slip({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser();
  const p = await db.payment.findFirst({
    where: { id: (await params).id, ...paymentVisibility(u) },
    include: { employee: true },
  });
  if (!p) notFound();
  const money = (v: number) => formatMoney(v, u.currency);
  return (
    <article className="ek-panel mx-auto max-w-3xl">
      <div className="ek-row">
        <h2>{u.companyName}</h2>
        <Print />
      </div>
      <h1 className="my-6 text-2xl font-bold">Fletëpagesa · {p.payPeriod}</h1>
      <p>
        {p.employee.firstName} {p.employee.lastName} · {p.employee.employeeNumber}
      </p>
      <p className="mb-6">
        {isoDay(p.paymentDate)} · {p.reference} <StatusBadge status={p.status} />
      </p>
      {p.baseCents !== null && (
        <>
          <div className="ek-line">
            Paga bazë <b>{money(p.baseCents)}</b>
          </div>
          <div className="ek-line">
            Bonus <b>{money(p.bonusCents)}</b>
          </div>
          <div className="ek-line">
            {p.overtimeMinutes} min × {money(p.overtimeRateCents)} / orë{" "}
            <b>{money(Math.round((p.overtimeMinutes * p.overtimeRateCents) / 60))}</b>
          </div>
        </>
      )}
      <div className="ek-line">
        Bruto <b>{money(p.grossCents)}</b>
      </div>
      <div className="ek-line">
        Zbritjet <b>− {money(p.deductionCents)}</b>
      </div>
      <div className="ek-line text-xl">
        Neto <b>{money(p.netCents)}</b>
      </div>
    </article>
  );
}
