import { expect, it, vi } from "vitest";
import { evaluate, fix, locate, denied, inaccurate, outside } from "./geofence";
const site = {
  name: "A",
  latitude: 0,
  longitude: 0,
  active: true,
  requireCheckout: true,
  radius: 100,
};
const point = (meters: number) => ({
  latitude: ((meters / 6371000) * 180) / Math.PI,
  longitude: 0,
  accuracy: 5,
  timestamp: 100000,
});
it.each([50, 99, 100, 101, 150])("checks %i meters", (meters) => {
  expect(evaluate(site, point(meters), 100000, false).error).toBe(
    meters <= 100 ? null : outside,
  );
});
it("honors radius and checkout policy", () => {
  expect(
    evaluate({ ...site, radius: 200 }, point(150), 100000, false).error,
  ).toBeNull();
  expect(evaluate(site, point(150), 100000, true).error).toBeTruthy();
  expect(
    evaluate({ ...site, requireCheckout: false }, point(150), 100000, true)
      .error,
  ).toBeNull();
});
it("rejects stale, future, inaccurate and invalid fixes", () => {
  for (const now of [94000, 130001])
    expect(evaluate(site, point(0), now, false).error).toBeTruthy();
  expect(
    evaluate(site, { ...point(0), accuracy: 51 }, 100000, true).error,
  ).toBe(inaccurate);
  for (const extra of [
    { accuracy: 0 },
    { longitude: 181 },
    { latitude: -91 },
    { inside: true },
    { distance: 0 },
  ])
    expect(fix.safeParse({ ...point(0), ...extra }).success).toBe(false);
});
it("requests uncached readings and rejects denied permissions", async () => {
  const getCurrentPosition = vi.fn((_success, fail) => fail());
  vi.stubGlobal("window", { isSecureContext: true });
  vi.stubGlobal("navigator", { geolocation: { getCurrentPosition } });
  try {
    await expect(locate()).rejects.toThrow(denied);
    expect(getCurrentPosition).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
      expect.objectContaining({ maximumAge: 0, enableHighAccuracy: true }),
    );
  } finally {
    vi.unstubAllGlobals();
  }
});
