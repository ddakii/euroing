import { describe, expect, it } from "vitest";
import { canAccessEmployee, hasPermission } from "./permissions";

describe("autorizimi", () => {
  it("punonjësi nuk sheh pagesat e të tjerëve", () => {
    expect(hasPermission("EMPLOYEE", "payments.view_all")).toBe(false);
    expect(hasPermission("EMPLOYEE", "payments.view_own")).toBe(true);
    expect(hasPermission("EMPLOYEE", "audit.view")).toBe(false);
    expect(hasPermission("EMPLOYEE", "employees.view")).toBe(false);
    expect(hasPermission("EMPLOYEE", "vehicles.view")).toBe(false);
    expect(hasPermission("EMPLOYEE", "inventory.view")).toBe(false);
    expect(hasPermission("EMPLOYEE", "reports.view")).toBe(false);
    expect(hasPermission("EMPLOYEE", "settings.view")).toBe(false);
  });

  it("menaxheri sheh vetëm ekipin", () => {
    expect(hasPermission("MANAGER", "employees.view_team")).toBe(true);
    expect(hasPermission("MANAGER", "employees.view_all")).toBe(false);
    expect(
      canAccessEmployee({ role: "MANAGER", employeeId: "m1" }, { id: "e1", managerId: "m1" }),
    ).toBe(true);
    expect(
      canAccessEmployee({ role: "MANAGER", employeeId: "m1" }, { id: "e2", managerId: "other" }),
    ).toBe(false);
  });

  it("punonjësi nuk sheh profilin e tjetrit", () => {
    expect(
      canAccessEmployee({ role: "EMPLOYEE", employeeId: "e1" }, { id: "e2", managerId: "m1" }),
    ).toBe(false);
    expect(
      canAccessEmployee({ role: "EMPLOYEE", employeeId: "e1" }, { id: "e1", managerId: "m1" }),
    ).toBe(true);
  });

  it("admini ka qasje të gjerë, super admini ka audit", () => {
    expect(hasPermission("ADMIN", "payments.manage")).toBe(true);
    expect(hasPermission("ADMIN", "settings.system")).toBe(false);
    expect(hasPermission("SUPER_ADMIN", "settings.system")).toBe(true);
    expect(hasPermission("SUPER_ADMIN", "audit.view")).toBe(true);
  });
});
