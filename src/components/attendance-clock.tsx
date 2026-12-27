"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { MapPin, LocateFixed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { locate, denied, type Site } from "@/lib/geofence";

type State = {
  site: Site | null;
  timezone: string;
  overnight: boolean;
  clockIn?: string;
  clockOut?: string;
  totalMinutes?: number;
};
const url = "/api/attendance/clock";
async function status() {
  const json = await (await fetch(url, { cache: "no-store" })).json();
  if (!json.ok) throw new Error();
  return json.data as State;
}
export function AttendanceClock({ refresh }: { refresh?: () => void }) {
  const [state, setState] = useState<State>();
  const [now, setNow] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [reading, setReading] = useState<{
    distance?: number;
    inside?: boolean;
    accuracy?: number;
  }>({});
  useEffect(() => {
    function update() {
      status()
        .then(setState)
        .catch(() => setMessage("Nuk u lexua prezenca."));
    }
    update();
    const poll = setInterval(update, 60000);
    const timer = setInterval(() => setNow(Date.now()), 1000);
    window.addEventListener("focus", update);
    return () => {
      clearInterval(timer);
      clearInterval(poll);
      window.removeEventListener("focus", update);
    };
  }, []);
  async function send(action: string) {
    setBusy(true);
    setReading({});
    setMessage("");
    try {
      const point = await locate().catch(() => null);
      setReading({ accuracy: point?.accuracy });
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, point }),
      });
      const json = await response.json();
      const result = json.ok ? json.data : json.result;
      setReading({
        accuracy: point?.accuracy,
        distance: result?.distance,
        inside: result?.inside,
      });
      setMessage(
        !point
          ? denied
          : !json.ok
            ? json.error.message
            : action === "in"
              ? "Hyrja në punë është regjistruar me sukses."
              : action === "out"
                ? "Dalja nga puna është regjistruar me sukses."
                : "",
      );
      if (json.ok && action !== "preview") refresh?.();
      setState(await status());
    } catch {
      setMessage("Kontrolloni lidhjen dhe rifreskoni faqen.");
    } finally {
      setBusy(false);
    }
  }
  const site = state?.site;
  const minutes =
    state?.totalMinutes ?? (state?.clockIn ? Math.max(0, Math.floor((now - Date.parse(state.clockIn)) / 60000)) : 0);
  const active = state?.clockIn && !state.clockOut;
  return (
    <Card className="mb-6">
      <CardContent className="space-y-4 pt-5 text-sm">
        <div className="flex flex-wrap justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <MapPin size={20} />
            {site?.name ?? (state ? "Pa lokacion të caktuar" : "Prezenca ime")}
            {site && !site.active ? " · Joaktiv" : ""}
          </h2>
          <span>
            {now
              ? new Date(now).toLocaleString("sq-AL", {
                  timeZone: state?.timezone,
                })
              : "—"}
          </span>
        </div>
        {state && !site && (
          <p className="text-[var(--muted)]">Kontaktoni administratorin për t’ju caktuar një lokacion pune.</p>
        )}
        {state?.overnight && active && (
          <p role="alert" className="text-amber-800">
            Turni i mëparshëm është ende i hapur.{" "}
            <Link className="underline" href="/attendance/corrections">
              Kërko korrigjim
            </Link>
          </p>
        )}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Gjendja", active ? "Në punë" : state?.clockOut ? "Ka dalë" : "Pa hyrje"],
            ["Rrezja", site ? site.radius + " m" : "—"],
            ["Distanca", reading.distance == null ? "—" : reading.distance.toFixed(1) + " m"],
            ["Saktësia GPS", reading.accuracy == null ? "—" : "±" + reading.accuracy.toFixed(1) + " m"],
          ].map(([title, value]) => (
            <div key={title} className="rounded-xl bg-[var(--soft)] p-3">
              <div className="text-xs text-[var(--muted)]">{title}</div>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <strong>
            {state?.overnight ? "Orët e turnit" : "Orët sot"} · {Math.floor(minutes / 60)} h {minutes % 60} min
          </strong>
          <Button variant="outline" disabled={busy || !site?.active} onClick={() => send("preview")}>
            <LocateFixed size={16} /> Verifiko lokacionin
          </Button>
        </div>
        <div aria-live="polite" className="empty:hidden">
          {busy ? (
            "Duke verifikuar lokacionin tuaj…"
          ) : (
            <>
              {reading.inside != null && (
                <p className={reading.inside ? "text-green-700" : "text-red-700"}>
                  {reading.inside ? "● Jeni brenda zonës së autorizuar." : "● Jashtë zonës"}
                </p>
              )}
              {message}
            </>
          )}
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <Button disabled={busy || !site?.active || !!state?.clockIn} onClick={() => send("in")}>
            Hyrja në punë
          </Button>
          <Button variant="outline" disabled={busy || !active || !site?.active} onClick={() => send("out")}>
            Dalja nga puna
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
