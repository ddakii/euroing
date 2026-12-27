import type { Role } from "@prisma/client";

const EMPLOYEE_ALLOWED = [
  "/",
  "/tasks",
  "/schedule",
  "/payments",
  "/attendance",
  "/time-off",
  "/requests",
  "/messages",
  "/notifications",
  "/documents",
  "/profile",
  "/search",
];

export function isEmployeeBlockedPath(pathname: string) {
  if (pathname.startsWith("/employees")) return true;
  if (EMPLOYEE_ALLOWED.some((path) => pathname === path || (path !== "/" && pathname.startsWith(`${path}/`)))) {
    return false;
  }
  return true;
}

export function canOpenPath(role: Role, pathname: string) {
  if (
    role === "MANAGER" &&
    ["/audit-logs", "/users", "/workplaces", "/employees/new", "/vehicles/new"].includes(pathname)
  )
    return false;
  if (role === "ADMIN" && pathname === "/audit-logs") return false;
  if (role !== "EMPLOYEE") return true;
  return !isEmployeeBlockedPath(pathname);
}

export const EMPLOYEE_HOME_ACTIONS = [
  { href: "/schedule", label: "Orari im", hint: "Turnet dhe disponueshmëria" },
  { href: "/tasks", label: "Detyrat e mia", hint: "Projektet dhe afatet" },
  { href: "/payments", label: "Pagesat e mia", hint: "Shikoni pagën dhe historikun" },
  { href: "/time-off", label: "Kërko leje", hint: "Pushime, sëmundje ose ditë personale" },
  { href: "/requests", label: "Dërgo kërkesë", hint: "Pajisje, orar ose pyetje" },
  { href: "/attendance", label: "Prezenca ime", hint: "Ditët e punës" },
  { href: "/messages", label: "Mesazhet", hint: "Flisni me menaxherin" },
  { href: "/notifications", label: "Njoftimet", hint: "Lajme nga kompania" },
] as const;
