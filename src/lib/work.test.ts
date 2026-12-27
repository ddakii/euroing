import { describe, it, expect } from "vitest";
import { payroll, workMetrics, localMinute } from "./work";
import { canAccessEmployee } from "./auth/permissions";
import { canOpenPath } from "./access";

describe("workforce policy", () => {
  it("calculates overtime in cents, rounding only the final supplement", () => {
    expect(payroll(100000, 5000, 35, 1250, 3000)).toEqual({ gross: 105729, net: 102729, overtime: 729 });
    expect(payroll(100000, 0, 0, 0, 0).net).toBe(100000);
  });
  it("uses local shift times and planned duration", () => {
    const row = { clockIn: new Date("2026-06-10T06:15Z"), clockOut: new Date("2026-06-10T13:55Z"), totalMinutes: 460 };
    expect(workMetrics(row, { startMinute: 480, endMinute: 960 }, 420, "Europe/Tirane")).toEqual({
      late: 15,
      early: 5,
      overtime: 0,
    });
    expect(workMetrics(row, undefined, 420, "Europe/Tirane")).toEqual({ late: 0, early: 0, overtime: 40 });
    expect(localMinute(new Date("2026-12-10T06:15Z"), "Europe/Tirane")).toBe(435);
  });
  it("does not count missing checkouts as overtime", () => {
    expect(
      workMetrics({ clockIn: new Date(), clockOut: null, totalMinutes: null }, undefined, 480, "UTC").overtime,
    ).toBe(0);
  });
  it("does not give an unlinked manager access to unassigned staff", () => {
    expect(canAccessEmployee({ role: "MANAGER", employeeId: null }, { id: "e", managerId: null })).toBe(false);
  });
  it("allows mobile self service", () => {
    for (const path of ["/tasks", "/schedule", "/attendance/corrections", "/payments/1"])
      expect(canOpenPath("EMPLOYEE", path)).toBe(true);
  });
});
