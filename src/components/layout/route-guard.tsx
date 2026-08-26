"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { Role } from "@prisma/client";
import { canOpenPath } from "@/lib/access";

export function RouteGuard({ role, employeeId }: { role: Role; employeeId: string | null }) {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (canOpenPath(role, pathname)) return;
    if (role === "EMPLOYEE" && pathname.startsWith("/employees/") && employeeId && pathname === `/employees/${employeeId}`) {
      return;
    }
    router.replace("/");
  }, [role, pathname, router, employeeId]);

  if (role === "EMPLOYEE" && pathname.startsWith("/employees/") && employeeId && pathname === `/employees/${employeeId}`) {
    return null;
  }
  if (!canOpenPath(role, pathname)) {
    return <p className="p-6 text-base text-slate-500">Duke u kthyer te ballina…</p>;
  }
  return null;
}
