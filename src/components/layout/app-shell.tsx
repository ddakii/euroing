"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { MobileDrawer } from "@/components/layout/mobile-nav";
import { EmployeeBottomNav } from "@/components/layout/bottom-nav";
import { RouteGuard } from "@/components/layout/route-guard";
import { canOpenPath } from "@/lib/access";
import { fullName } from "@/lib/utils";
import type { Role } from "@prisma/client";

export function AppShell({
  role,
  firstName,
  lastName,
  position,
  employeeId,
  unread,
  children,
}: {
  role: Role;
  firstName: string;
  lastName: string;
  position: string;
  employeeId: string | null;
  unread: number;
  children: React.ReactNode;
}) {
  const [menu, setMenu] = useState(false);
  const pathname = usePathname();
  const ownProfile = role === "EMPLOYEE" && employeeId && pathname === `/employees/${employeeId}`;
  const allowed = canOpenPath(role, pathname) || Boolean(ownProfile);
  const name = fullName(firstName, lastName);

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar role={role} name={name} position={position} />
      <MobileDrawer open={menu} onClose={() => setMenu(false)} role={role} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar role={role} unread={unread} name={name} position={position} onMenu={() => setMenu(true)} />
        <main className={`mx-auto w-full max-w-[1400px] flex-1 p-4 md:p-7 ${role === "EMPLOYEE" ? "pb-24 lg:pb-7" : ""}`}>
          <RouteGuard role={role} employeeId={employeeId} />
          {allowed ? children : null}
        </main>
      </div>
      {role === "EMPLOYEE" ? <EmployeeBottomNav unread={unread} /> : null}
    </div>
  );
}
