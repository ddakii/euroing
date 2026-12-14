"use client";
import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { TableShell } from "@/components/ui/table-shell";
import { Input } from "@/components/ui/input";
import { formatDateTime } from "@/lib/timezone";
type Worker = {
  id: string;
  firstName: string;
  lastName: string;
  employeeNumber: string;
  department: { name: string } | null;
  workplace: { name: string } | null;
  clockIn?: string;
  clockOut?: string;
  distance?: number;
  daily: number;
  weekly: number;
  monthly: number;
};
type Data = {
  day: string;
  rows: Worker[];
  timezone: string;
  rejections: {
    id: string;
    createdAt: string;
    employeeId: string;
    reason: string;
    action: string;
  }[];
};
const status = (w: Worker) =>
  w.clockOut ? "Ka dalë" : w.clockIn ? "Në punë" : "Pa hyrje";
const name = (w: Worker) =>
  w.firstName + " " + w.lastName + " · " + w.employeeNumber;
export function Monitor({ revision }: { revision: number }) {
  const [date, setDate] = useState("");
  const [data, setData] = useState<Data>();
  const [filters, setFilters] = useState(["", "", "", ""]);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const res = await fetch("/api/attendance/monitor?date=" + date, {
          signal: controller.signal,
        });
        const json = await res.json();
        if (!json.ok) throw new Error();
        setData(json.data);
        setError(false);
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }
    void load();
    const timer = setInterval(load, 60000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [date, revision]);
  const fields = [
    name,
    (w: Worker) => w.department?.name ?? "—",
    (w: Worker) => w.workplace?.name ?? "—",
    status,
  ];
  const rows = data?.rows ?? [];
  const filtered = rows.filter((w) =>
    fields.every((fn, i) => !filters[i] || filters[i] === fn(w)),
  );
  const time = (value?: string) =>
    value ? formatDateTime(value, data?.timezone) : "—";
  return (
    <Card className="mb-6">
      <CardContent className="space-y-4 pt-5 text-sm">
        <h2 className="text-lg font-semibold">Prezenca ditore</h2>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
          <Input
            aria-label="Data"
            type="date"
            value={date || data?.day || ""}
            onChange={(e) => setDate(e.target.value)}
          />
          {["Punonjësi", "Departamenti", "Lokacioni", "Gjendja"].map(
            (label, i) => (
              <select
                key={label}
                aria-label={label}
                className="h-10 min-w-0 rounded-lg border px-2"
                value={filters[i]}
                onChange={(e) =>
                  setFilters(
                    filters.map((v, j) => (i === j ? e.target.value : v)),
                  )
                }
              >
                <option value="">{label}</option>
                {[...new Set(rows.map(fields[i]).concat(filters[i] || []))].map(
                  (v) => (
                    <option key={v}>{v}</option>
                  ),
                )}
              </select>
            ),
          )}
        </div>
        {error ? (
          "Leximi dështoi."
        ) : (
          <TableShell>
            <table>
              <thead>
                <tr>
                  {[
                    "Punonjësi",
                    "Gjendja",
                    "Lokacioni",
                    "Hyrja",
                    "Dalja",
                    "Distanca",
                    "Orë / ditë",
                    "Javë",
                    "Muaj",
                  ].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((w) => (
                  <tr key={w.id}>
                    <td>{name(w)}</td>
                    <td>{status(w)}</td>
                    <td>{w.workplace?.name ?? "—"}</td>
                    <td>{time(w.clockIn)}</td>
                    <td>{time(w.clockOut)}</td>
                    <td>
                      {w.distance == null ? "—" : w.distance.toFixed(1) + " m"}
                    </td>
                    {[w.daily, w.weekly, w.monthly].map((v, i) => (
                      <td key={i}>{(v / 60).toFixed(2)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </TableShell>
        )}
        <details>
          <summary className="cursor-pointer">
            Tentativat e refuzuara · 100 të fundit në 30 ditë
          </summary>
          {data?.rejections.map((r) => (
            <p className="border-b py-2" key={r.id}>
              {time(r.createdAt)} ·{" "}
              {rows.filter((w) => w.id === r.employeeId).map(name)} ·{" "}
              {r.action === "out"
                ? "Dalje"
                : r.action === "in"
                  ? "Hyrje"
                  : "GPS"}{" "}
              · {r.reason}
            </p>
          ))}
        </details>
      </CardContent>
    </Card>
  );
}
