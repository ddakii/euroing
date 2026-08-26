import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const unread = await db.notification.count({
    where: { userId: user.id, readAt: null },
  });

  return (
    <AppShell
      role={user.role}
      firstName={user.firstName}
      lastName={user.lastName}
      position={user.position}
      employeeId={user.employeeId}
      unread={unread}
    >
      {children}
    </AppShell>
  );
}
