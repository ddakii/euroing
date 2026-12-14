import { z } from "zod";

export const coordinates = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});
export const fix = coordinates
  .extend({
    accuracy: z.number().positive(),
    timestamp: z.number().int().positive(),
  })
  .strict();
export type Fix = z.infer<typeof fix>;
export type Site = z.infer<typeof coordinates> & {
  radius: number;
  active: boolean;
  name: string;
  requireCheckout: boolean;
};
export const denied = "Ju lutem aktivizoni lokacionin në pajisjen tuaj.";
export const outside = "Jeni jashtë zonës së autorizuar për të filluar punën.";
export const inaccurate =
  "Saktësia e lokacionit nuk është e mjaftueshme. Provoni përsëri.";
export function locate(): Promise<Fix> {
  return new Promise((resolve, reject) => {
    if (!window.isSecureContext || !navigator.geolocation)
      return reject(new Error(denied));
    navigator.geolocation.getCurrentPosition(
      ({ coords: { latitude, longitude, accuracy }, timestamp }) =>
        resolve({
          latitude,
          longitude,
          accuracy,
          timestamp: Math.trunc(timestamp),
        }),
      () => reject(new Error(denied)),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 },
    );
  });
}
export function evaluate(
  site: Site,
  point: Fix,
  now: number,
  checkout: boolean,
) {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((point.latitude - site.latitude) * rad) / 2) ** 2 +
    Math.cos(point.latitude * rad) *
      Math.cos(site.latitude * rad) *
      Math.sin(((point.longitude - site.longitude) * rad) / 2) ** 2;
  const distance = 12742000 * Math.asin(Math.sqrt(Math.min(1, a)));
  const inside = distance <= site.radius + 1e-8;
  const age = now - point.timestamp;
  const error =
    age > 30000 || age < -5000
      ? "Lokacioni ka skaduar. Provoni përsëri."
      : point.accuracy > Math.min(50, site.radius)
        ? inaccurate
        : !inside && (!checkout || site.requireCheckout)
          ? checkout
            ? "Jeni jashtë zonës së autorizuar për të përfunduar punën."
            : outside
          : null;
  return {
    distance,
    inside:
      age > 30000 || age < -5000 || error === inaccurate ? undefined : inside,
    error,
  };
}
