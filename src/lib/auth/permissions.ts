import type { Role } from "@prisma/client";

export type Permission =
  | "employees.view"
  | "employees.view_all"
  | "employees.view_team"
  | "employees.manage"
  | "employees.delete"
  | "users.manage"
  | "payments.view_own"
  | "payments.view_team"
  | "payments.view_all"
  | "payments.manage"
  | "attendance.view_own"
  | "attendance.view_team"
  | "attendance.view_all"
  | "attendance.manage"
  | "timeoff.view_own"
  | "timeoff.view_team"
  | "timeoff.view_all"
  | "timeoff.approve"
  | "requests.view_own"
  | "requests.view_team"
  | "requests.view_all"
  | "requests.approve"
  | "messages.use"
  | "announcements.manage"
  | "inventory.view"
  | "inventory.manage"
  | "inventory.request"
  | "vehicles.view"
  | "vehicles.manage"
  | "maintenance.view"
  | "maintenance.manage"
  | "documents.view"
  | "documents.manage"
  | "reports.view"
  | "reports.limited"
  | "notifications.manage"
  | "settings.view"
  | "settings.manage"
  | "settings.system"
  | "audit.view";

const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  SUPER_ADMIN: [
    "employees.view",
    "employees.view_all",
    "employees.manage",
    "employees.delete",
    "users.manage",
    "payments.view_own",
    "payments.view_all",
    "payments.manage",
    "attendance.view_own",
    "attendance.view_all",
    "attendance.manage",
    "timeoff.view_own",
    "timeoff.view_all",
    "timeoff.approve",
    "requests.view_own",
    "requests.view_all",
    "requests.approve",
    "messages.use",
    "announcements.manage",
    "inventory.view",
    "inventory.manage",
    "inventory.request",
    "vehicles.view",
    "vehicles.manage",
    "maintenance.view",
    "maintenance.manage",
    "documents.view",
    "documents.manage",
    "reports.view",
    "notifications.manage",
    "settings.view",
    "settings.manage",
    "settings.system",
    "audit.view",
  ],
  ADMIN: [
    "employees.view",
    "employees.view_all",
    "employees.manage",
    "users.manage",
    "payments.view_own",
    "payments.view_all",
    "payments.manage",
    "attendance.view_own",
    "attendance.view_all",
    "attendance.manage",
    "timeoff.view_own",
    "timeoff.view_all",
    "timeoff.approve",
    "requests.view_own",
    "requests.view_all",
    "requests.approve",
    "messages.use",
    "announcements.manage",
    "inventory.view",
    "inventory.manage",
    "inventory.request",
    "vehicles.view",
    "vehicles.manage",
    "maintenance.view",
    "maintenance.manage",
    "documents.view",
    "documents.manage",
    "reports.view",
    "notifications.manage",
    "settings.view",
    "settings.manage",
  ],
  MANAGER: [
    "employees.view",
    "employees.view_team",
    "payments.view_own",
    "payments.view_team",
    "attendance.view_own",
    "attendance.view_team",
    "attendance.manage",
    "timeoff.view_own",
    "timeoff.view_team",
    "timeoff.approve",
    "requests.view_own",
    "requests.view_team",
    "requests.approve",
    "messages.use",
    "announcements.manage",
    "inventory.view",
    "inventory.manage",
    "inventory.request",
    "vehicles.view",
    "maintenance.view",
    "documents.view",
    "reports.limited",
    "settings.view",
  ],
  EMPLOYEE: [
    "payments.view_own",
    "attendance.view_own",
    "timeoff.view_own",
    "requests.view_own",
    "messages.use",
    "inventory.request",
    "documents.view",
  ],
};

export function hasPermission(role: Role, permission: Permission) {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function requirePermission(role: Role, permission: Permission) {
  if (!hasPermission(role, permission)) {
    throw new Error("FORBIDDEN");
  }
}

export function isAdminRole(role: Role) {
  return role === "SUPER_ADMIN" || role === "ADMIN";
}

export function canAccessEmployee(
  actor: { role: Role; employeeId?: string | null },
  target: { id: string; managerId?: string | null },
) {
  if (isAdminRole(actor.role)) return true;
  if (actor.role === "EMPLOYEE") return actor.employeeId === target.id;
  if (actor.role === "MANAGER") {
    return !!actor.employeeId && (actor.employeeId === target.id || target.managerId === actor.employeeId);
  }
  return false;
}
