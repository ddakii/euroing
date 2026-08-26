import { describe, expect, it } from "vitest";
import { canOpenPath } from "./access";

describe("qasja e punëtorit", () => {
  it("nuk hap faqet e menaxhimit", () => {
    expect(canOpenPath("EMPLOYEE", "/employees")).toBe(false);
    expect(canOpenPath("EMPLOYEE", "/vehicles")).toBe(false);
    expect(canOpenPath("EMPLOYEE", "/inventory")).toBe(false);
    expect(canOpenPath("EMPLOYEE", "/reports")).toBe(false);
    expect(canOpenPath("EMPLOYEE", "/settings")).toBe(false);
    expect(canOpenPath("EMPLOYEE", "/audit-logs")).toBe(false);
    expect(canOpenPath("EMPLOYEE", "/users")).toBe(false);
    expect(canOpenPath("EMPLOYEE", "/maintenance")).toBe(false);
  });

  it("hap vetëm faqet e veta", () => {
    expect(canOpenPath("EMPLOYEE", "/")).toBe(true);
    expect(canOpenPath("EMPLOYEE", "/payments")).toBe(true);
    expect(canOpenPath("EMPLOYEE", "/time-off")).toBe(true);
    expect(canOpenPath("EMPLOYEE", "/requests")).toBe(true);
    expect(canOpenPath("ADMIN", "/employees")).toBe(true);
  });
});
