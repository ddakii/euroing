"use client";
import { useEffect, useRef, useState } from "react";
import type { Workplace } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { locate, denied } from "@/lib/geofence";

import { toast } from "sonner";
import "leaflet/dist/leaflet.css";

type Worker = {
  id: string;
  firstName: string;
  lastName: string;
  employeeNumber: string;
  department: { name: string } | null;
  workplaceId: string | null;
};
export default function Editor({
  sites,
  employees,
}: {
  sites: Workplace[];
  employees: Worker[];
}) {
  const [id, setId] = useState("");
  const site = sites.find((s) => s.id === id);
  return (
    <div className="space-y-4">
      <select
        aria-label="Lokacioni"
        className="w-full rounded-lg border p-3"
        value={id}
        onChange={(e) => setId(e.target.value)}
      >
        <option value="">+ Lokacion i ri</option>
        {sites.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name} · {s.radius} m {s.active ? "" : "(joaktiv)"}
          </option>
        ))}
      </select>
      <Form
        key={site ? site.id + site.updatedAt.toISOString() : "new"}
        site={site}
        employees={employees}
        sites={sites}
        reset={() => setId("")}
      />
    </div>
  );
}

function Form({
  site,
  employees,
  sites,
  reset,
}: {
  site?: Workplace;
  employees: Worker[];
  sites: Workplace[];
  reset: () => void;
}) {
  const [lat, setLat] = useState(String(site?.latitude ?? ""));
  const [lng, setLng] = useState(String(site?.longitude ?? ""));
  const [radius, setRadius] = useState(String(site?.radius ?? 100));
  const [workers, setWorkers] = useState(
    employees.filter((e) => e.workplaceId === site?.id).map((e) => e.id),
  );
  const [busy, setBusy] = useState(false);
  const element = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const [circle, setCircle] = useState<import("leaflet").Circle>();
  function select(latitude: number, longitude: number) {
    setLat(String(latitude));
    setLng(String(longitude));
  }
  useEffect(() => {
    let disposed = false;
    let map: import("leaflet").Map | undefined;
    import("leaflet").then((L) => {
      if (disposed || !element.current) return;
      map = L.map(element.current).setView([42.66, 21.16], 12);
      mapRef.current = map;
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      }).addTo(map);
      map.on("click", (e) => select(e.latlng.lat, e.latlng.wrap().lng));
      setCircle(L.circle([0, 0], { radius: 100 }));
    });
    return () => {
      disposed = true;
      map?.remove();
    };
  }, []);
  useEffect(() => {
    if (!circle || !element.current) return;
    if (
      !lat ||
      !lng ||
      Math.abs(+lat) > 90 ||
      Math.abs(+lng) > 180 ||
      !(+radius > 0)
    ) {
      circle.remove();
      return;
    }
    circle.setLatLng([+lat, +lng]).setRadius(+radius);
    const map = mapRef.current;
    if (map) {
      circle.addTo(map);
      map.fitBounds(circle.getBounds(), { maxZoom: 18, padding: [20, 20] });
    }
  }, [lat, lng, radius, circle]);
  async function submit(data: FormData, remove: boolean) {
    setBusy(true);
    try {
      const response = await fetch("/api/workplaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: site?.id ?? "",
          name: data.get("name"),
          address: data.get("address"),
          latitude: +lat,
          longitude: +lng,
          radius: +radius,
          active: data.has("active"),
          requireCheckout: data.has("checkout"),
          workers,
          remove,
        }),
      });
      if (response.redirected)
        return toast.error("Seanca ka skaduar. Hyni përsëri.");
      const json = await response.json();
      if (!json.ok) return toast.error(json.error.message);
      toast.success(remove ? "Lokacioni u fshi." : "Lokacioni u ruajt.");
      if (remove) reset();
      window.location.reload();
    } catch {
      toast.error(
        "Ruajtja nuk u konfirmua. Kontrolloni listën para se të provoni përsëri.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card>
      <CardContent className="pt-5">
        <form
          className="grid gap-4 text-sm lg:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            const remove =
              (e.nativeEvent as SubmitEvent).submitter?.id === "remove";
            if (
              !remove ||
              confirm("Të fshihet lokacioni dhe të hiqen caktimet?")
            )
              void submit(new FormData(e.currentTarget), remove);
          }}
        >
          <div className="space-y-3">
            <label className="block">
              Emri
              <Input name="name" required defaultValue={site?.name} />
            </label>
            <label className="block">
              Adresa
              <Input name="address" required defaultValue={site?.address} />
            </label>
            <div className="grid grid-cols-2 gap-2">
              {["Gjerësia", "Gjatësia"].map((label, i) => (
                <label key={label}>
                  {label}
                  <Input
                    type="number"
                    step="any"
                    min={i ? -180 : -90}
                    max={i ? 180 : 90}
                    required
                    value={i ? lng : lat}
                    onChange={(e) => (i ? setLng : setLat)(e.target.value)}
                  />
                </label>
              ))}
            </div>
            <label className="block">
              Rrezja (m)
              <Input
                required
                type="number"
                step="any"
                min="0"
                value={radius}
                onChange={(e) => setRadius(e.target.value)}
              />
            </label>
            <Button
              type="button"
              variant="outline"
              onClick={async () => {
                try {
                  const p = await locate();
                  select(p.latitude, p.longitude);
                } catch {
                  toast.error(denied);
                }
              }}
            >
              Përdor lokacionin tim
            </Button>
            <label className="block">
              <input
                type="checkbox"
                name="active"
                defaultChecked={site?.active ?? true}
              />{" "}
              Aktiv
            </label>
            <label className="block">
              <input
                type="checkbox"
                name="checkout"
                defaultChecked={site?.requireCheckout ?? true}
              />{" "}
              Kërko daljen brenda zonës
            </label>
          </div>
          <div>
            Zgjidhni pikën në hartë
            <div ref={element} className="relative z-0 mt-2 h-80 rounded-xl" />
          </div>
          <div className="space-y-2 lg:col-span-2">
            <strong>Punonjësit · {workers.length}</strong>
            <p>Caktimi zëvendëson lokacionin e mëparshëm.</p>
            <select
              aria-label="Shto grupin"
              className="rounded border p-2"
              value=""
              onChange={(e) =>
                setWorkers([
                  ...new Set([
                    ...workers,
                    ...employees
                      .filter((w) => w.department?.name === e.target.value)
                      .map((w) => w.id),
                  ]),
                ])
              }
            >
              <option value="">Shto departamentin</option>
              {[
                ...new Set(
                  employees.map((w) => w.department?.name).filter(Boolean),
                ),
              ].map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
            <div className="grid max-h-60 overflow-auto sm:grid-cols-2">
              {employees.map((w) => (
                <label className="py-2" key={w.id}>
                  <input
                    type="checkbox"
                    checked={workers.includes(w.id)}
                    onChange={(e) =>
                      setWorkers(
                        e.target.checked
                          ? [...workers, w.id]
                          : workers.filter((id) => id !== w.id),
                      )
                    }
                  />{" "}
                  {w.firstName} {w.lastName} · {w.employeeNumber}{" "}
                  {sites.find((s) => s.id === w.workplaceId)?.name}
                </label>
              ))}
            </div>
          </div>
          <Button disabled={busy}>Ruaj</Button>
          {site && (
            <Button variant="outline" disabled={busy} id="remove">
              Fshi lokacionin
            </Button>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
