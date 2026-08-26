import { describe, expect, it } from "vitest";
import { complianceStatus, reminderDaysLeft } from "@/lib/vehicle-compliance";

describe("skadimi i automjeteve", () => {
  const now = new Date("2026-08-18T00:00:00Z");

  it("shënon si të skaduar pas datës", () => {
    expect(complianceStatus(new Date("2026-08-17T00:00:00Z"), now)).toBe("EXPIRED");
  });

  it("shënon si së shpejti brenda 30 ditëve", () => {
    expect(complianceStatus(new Date("2026-09-01T00:00:00Z"), now)).toBe("EXPIRING_SOON");
  });

  it("nuk dërgon njoftim të dyfishtë për të njëjtën ditë", () => {
    expect(reminderDaysLeft(new Date("2026-09-17T00:00:00Z"), now, [30, 14, 7, 1])).toBe(30);
    expect(reminderDaysLeft(new Date("2026-09-10T00:00:00Z"), now, [30, 14, 7, 1])).toBeNull();
  });
});
