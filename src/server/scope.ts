import type { AuthUser } from "@/lib/auth/session";
import { Prisma } from "@prisma/client";

export function employeeVisibility(user: AuthUser): Prisma.EmployeeWhereInput {
  if (user.role === "EMPLOYEE") {
    return { companyId: user.companyId, id: user.employeeId ?? "__none__" };
  }
  if (user.role === "MANAGER") {
    return {
      companyId: user.companyId,
      OR: [{ id: user.employeeId ?? "__none__" }, { managerId: user.employeeId ?? "__none__" }],
    };
  }
  return { companyId: user.companyId };
}

export function paymentVisibility(user: AuthUser): Prisma.PaymentWhereInput {
  if (user.role === "EMPLOYEE") {
    return { companyId: user.companyId, employeeId: user.employeeId ?? "__none__" };
  }
  if (user.role === "MANAGER") {
    return {
      companyId: user.companyId,
      employee: { OR: [{ id: user.employeeId ?? "__none__" }, { managerId: user.employeeId ?? "__none__" }] },
    };
  }
  return { companyId: user.companyId };
}

export function attendanceVisibility(user: AuthUser): Prisma.AttendanceWhereInput {
  return { companyId: user.companyId, employee: employeeVisibility(user) };
}

export function timeOffVisibility(user: AuthUser): Prisma.TimeOffRequestWhereInput {
  return { companyId: user.companyId, employee: employeeVisibility(user) };
}

export function requestVisibility(user: AuthUser): Prisma.GeneralRequestWhereInput {
  return { companyId: user.companyId, employee: employeeVisibility(user) };
}

export function documentVisibility(user: AuthUser): Prisma.DocumentWhereInput {
  if (user.role === "EMPLOYEE") {
    return {
      companyId: user.companyId,
      OR: [{ ownerType: "COMPANY" }, { employeeId: user.employeeId ?? "__none__" }],
    };
  }
  if (user.role === "MANAGER") {
    return {
      companyId: user.companyId,
      OR: [
        { ownerType: "COMPANY" },
        { ownerType: "VEHICLE" },
        { employeeId: user.employeeId ?? "__none__" },
        { employee: { managerId: user.employeeId ?? "__none__" } },
      ],
    };
  }
  return { companyId: user.companyId };
}
