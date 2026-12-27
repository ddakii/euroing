import type { Role } from "@prisma/client";
import {
  Columns3,
  CalendarRange,
  MapPin,
  Bell,
  Boxes,
  CalendarDays,
  Car,
  ClipboardCheck,
  Clock,
  FileText,
  Home,
  LayoutDashboard,
  MessageSquare,
  Settings,
  Shield,
  User,
  Users,
  Wallet,
  Wrench,
  BarChart3,
  UserCog,
} from "lucide-react";
import { sq } from "@/lib/i18n/sq";
import { hasPermission, type Permission } from "@/lib/auth/permissions";

export const NAV_ITEMS: {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  permission?: Permission;
  roles?: Role[];
  group: "main" | "admin";
}[] = [
  { href: "/", label: sq.nav.home, icon: Home, roles: ["EMPLOYEE"], group: "main" },
  {
    href: "/",
    label: sq.nav.dashboard,
    icon: LayoutDashboard,
    roles: ["SUPER_ADMIN", "ADMIN", "MANAGER"],
    group: "main",
  },
  { href: "/profile", label: sq.nav.myProfile, icon: User, roles: ["EMPLOYEE"], group: "main" },
  { href: "/employees", label: sq.nav.employees, icon: Users, permission: "employees.view_team", group: "main" },
  { href: "/attendance", label: sq.nav.myAttendance, icon: Clock, roles: ["EMPLOYEE"], group: "main" },
  { href: "/attendance", label: sq.nav.attendance, icon: Clock, permission: "attendance.view_team", group: "main" },
  { href: "/schedule", label: "Planifikimi", icon: CalendarRange, group: "main" },
  { href: "/tasks", label: "Detyrat", icon: Columns3, group: "main" },
  { href: "/workplaces", label: "Lokacionet e Punës", icon: MapPin, roles: ["ADMIN", "SUPER_ADMIN"], group: "main" },
  { href: "/payments", label: sq.nav.myPayments, icon: Wallet, roles: ["EMPLOYEE"], group: "main" },
  { href: "/payments", label: sq.nav.payments, icon: Wallet, permission: "payments.view_team", group: "main" },
  { href: "/time-off", label: sq.nav.myTimeOff, icon: CalendarDays, roles: ["EMPLOYEE"], group: "main" },
  { href: "/time-off", label: sq.nav.timeOff, icon: CalendarDays, permission: "timeoff.view_team", group: "main" },
  { href: "/requests", label: sq.nav.myRequests, icon: ClipboardCheck, roles: ["EMPLOYEE"], group: "main" },
  { href: "/requests", label: sq.nav.requests, icon: ClipboardCheck, permission: "requests.view_team", group: "main" },
  { href: "/messages", label: sq.nav.messages, icon: MessageSquare, permission: "messages.use", group: "main" },
  { href: "/inventory", label: sq.nav.inventory, icon: Boxes, permission: "inventory.view", group: "main" },
  { href: "/vehicles", label: sq.nav.vehicles, icon: Car, permission: "vehicles.view", group: "main" },
  { href: "/maintenance", label: sq.nav.maintenance, icon: Wrench, permission: "maintenance.view", group: "main" },
  { href: "/notifications", label: sq.nav.notifications, icon: Bell, group: "main" },
  { href: "/documents", label: sq.nav.myDocuments, icon: FileText, roles: ["EMPLOYEE"], group: "main" },
  {
    href: "/documents",
    label: sq.nav.documents,
    icon: FileText,
    roles: ["SUPER_ADMIN", "ADMIN", "MANAGER"],
    group: "main",
  },
  { href: "/reports", label: sq.nav.reports, icon: BarChart3, permission: "reports.limited", group: "main" },
  { href: "/users", label: sq.nav.users, icon: UserCog, permission: "users.manage", group: "admin" },
  { href: "/audit-logs", label: sq.nav.audit, icon: Shield, permission: "audit.view", group: "admin" },
  { href: "/settings", label: sq.nav.settings, icon: Settings, permission: "settings.view", group: "admin" },
];

export function visibleNav(role: Role) {
  return NAV_ITEMS.filter((item) => {
    if (item.roles) return item.roles.includes(role);
    if (!item.permission) return true;
    if (item.permission === "reports.limited") {
      return hasPermission(role, "reports.limited") || hasPermission(role, "reports.view");
    }
    if (item.permission === "employees.view_team") {
      return hasPermission(role, "employees.view_team") || hasPermission(role, "employees.view_all");
    }
    if (item.permission === "attendance.view_team") {
      return hasPermission(role, "attendance.view_team") || hasPermission(role, "attendance.view_all");
    }
    if (item.permission === "payments.view_team") {
      return hasPermission(role, "payments.view_team") || hasPermission(role, "payments.view_all");
    }
    if (item.permission === "timeoff.view_team") {
      return hasPermission(role, "timeoff.view_team") || hasPermission(role, "timeoff.view_all");
    }
    if (item.permission === "requests.view_team") {
      return hasPermission(role, "requests.view_team") || hasPermission(role, "requests.view_all");
    }
    return hasPermission(role, item.permission);
  });
}

export const EMPLOYEE_BOTTOM_NAV = [
  { href: "/", label: sq.nav.home, icon: Home },
  { href: "/payments", label: sq.nav.payShort, icon: Wallet },
  { href: "/time-off", label: sq.nav.leaveShort, icon: CalendarDays },
  { href: "/requests", label: sq.nav.requestShort, icon: ClipboardCheck },
  { href: "/notifications", label: sq.nav.alertsShort, icon: Bell },
] as const;
