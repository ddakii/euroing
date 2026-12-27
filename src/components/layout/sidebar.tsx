"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, LogOut } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Avatar } from "@/components/ui/avatar";
import { visibleNav } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { sq } from "@/lib/i18n/sq";
import type { Role } from "@prisma/client";

export function Sidebar({ role, name, position }: { role: Role; name: string; position: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const items = visibleNav(role);
  const [collapsed, setCollapsed] = useState(false);
  const [first, ...rest] = name.split(" ");
  const main = items.filter((item) => item.group === "main");
  const admin = items.filter((item) => item.group === "admin");

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    window.localStorage.setItem("euroing-sidebar", next ? "1" : "0");
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-screen shrink-0 flex-col bg-[#102f2b] text-white/80 transition-[width] duration-300 lg:flex",
        collapsed ? "w-[84px]" : "w-[244px]",
      )}
    >
      <div
        className={cn(
          "flex items-center border-b border-white/8 px-4 py-5",
          collapsed ? "flex-col gap-2" : "justify-between",
        )}
      >
        <Link href="/" className={cn("block", collapsed ? "w-10" : "w-[148px]")}>
          {collapsed ? <Logo width={40} mark onDark priority /> : <Logo width={148} onDark priority />}
        </Link>
        <button
          type="button"
          onClick={toggle}
          className="hidden rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white xl:inline-flex"
          aria-label={collapsed ? "Zgjero menunë" : "Ngushto menunë"}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        <NavGroup title={sq.nav.operations} collapsed={collapsed} items={main} pathname={pathname} />
        {admin.length > 0 ? (
          <NavGroup title={sq.nav.administration} collapsed={collapsed} items={admin} pathname={pathname} />
        ) : null}
      </nav>
      <div className="border-t border-white/8 p-3">
        <div className={cn("mb-3 flex items-center gap-3", collapsed && "justify-center")}>
          <Avatar firstName={first} lastName={rest.join(" ") || first} size="sm" className="bg-white/20 text-white" />
          {!collapsed ? (
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-white">{name}</p>
              <p className="truncate text-xs text-white/65">{position}</p>
            </div>
          ) : null}
        </div>
        <button
          onClick={logout}
          className={cn(
            "flex h-10 w-full items-center justify-center gap-2 rounded-[10px] text-sm text-white/80 transition-colors hover:bg-white/10 hover:text-white",
            !collapsed && "px-3",
          )}
        >
          <LogOut className="h-4 w-4" />
          {!collapsed ? sq.nav.logout : null}
        </button>
      </div>
    </aside>
  );
}

function NavGroup({
  title,
  collapsed,
  items,
  pathname,
}: {
  title: string;
  collapsed: boolean;
  items: ReturnType<typeof visibleNav>;
  pathname: string;
}) {
  if (items.length === 0) return null;
  return (
    <div>
      {!collapsed ? (
        <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/55">{title}</p>
      ) : null}
      <div className="space-y-0.5">
        {items.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={`${item.href}-${item.label}`}
              href={item.href}
              aria-current={active ? "page" : undefined}
              title={item.label}
              className={cn(
                "relative flex items-center gap-3 rounded-[10px] px-3 py-2 text-[13px] transition-colors",
                collapsed && "justify-center px-0",
                active ? "bg-[#abf4cd] text-[#103c37] font-bold" : "hover:bg-white/6 hover:text-white",
              )}
            >
              {active ? (
                <span className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full bg-[var(--primary)]" />
              ) : null}
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed ? item.label : null}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
