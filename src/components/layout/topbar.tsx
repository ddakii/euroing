"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, ChevronDown, LogOut, Menu, Search, Settings, User } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Logo } from "@/components/brand/logo";
import { visibleNav } from "@/lib/nav";
import { hasPermission } from "@/lib/auth/permissions";
import { sq } from "@/lib/i18n/sq";
import type { Role } from "@prisma/client";

export function Topbar({
  role,
  unread,
  name,
  position,
  onMenu,
}: {
  role: Role;
  unread: number;
  name: string;
  position: string;
  onMenu: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const items = visibleNav(role);
  const current = items.find((item) => (item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)));
  const showSearch = role !== "EMPLOYEE";
  const canSettings = hasPermission(role, "settings.view");
  const [first, ...rest] = name.split(" ");

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!showSearch) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        document.getElementById("global-search")?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showSearch]);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false);
    }
    window.addEventListener("mousedown", onClick);
    return () => window.removeEventListener("mousedown", onClick);
  }, []);

  function onSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!q.trim()) return;
    router.push(`/search?q=${encodeURIComponent(q.trim())}`);
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-20 flex h-[68px] items-center gap-3 border-b border-[var(--border)] bg-[color-mix(in_srgb,var(--surface)_88%,transparent)] px-4 backdrop-blur-md md:px-6">
      <button className="rounded-lg p-2 text-[var(--muted)] lg:hidden" onClick={onMenu} aria-label="Hap menunë">
        <Menu className="h-5 w-5" />
      </button>
      <Link href="/" className="min-w-0 shrink-0 lg:hidden">
        <Logo width={118} />
      </Link>
      <div className="min-w-0 max-lg:hidden">
        <p className="truncate text-[18px] font-semibold tracking-[-0.02em] text-[var(--ink)]">
          {current?.label || sq.nav.home}
        </p>
      </div>
      {showSearch ? (
        <form onSubmit={onSearch} className="hidden max-w-md flex-1 md:ml-auto md:block">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-[var(--muted)]" />
            <input
              id="global-search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={`${sq.common.search} (Ctrl + K)`}
              className="h-10 w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-elevated)] pl-9 pr-3 text-sm focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
            />
          </div>
        </form>
      ) : (
        <div className="flex-1" />
      )}
      <Link
        href="/notifications"
        className="relative ml-auto rounded-[10px] p-2 text-[var(--muted)] transition-colors hover:bg-[var(--soft)] hover:text-[var(--ink)] md:ml-0"
        aria-label={sq.nav.notifications}
      >
        <Bell className="h-5 w-5" />
        {unread > 0 ? (
          <span className="absolute right-1 top-1 rounded-full bg-[var(--primary)] px-1.5 text-[10px] font-semibold text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        ) : null}
      </Link>
      <div className="relative" ref={menuRef}>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-2 rounded-[10px] py-1 pl-1 pr-2 text-left transition-colors hover:bg-[var(--soft)]"
        >
          <Avatar firstName={first} lastName={rest.join(" ") || first} size="sm" />
          <span className="hidden min-w-0 sm:block">
            <span className="block truncate text-sm font-medium text-[var(--ink)]">{name}</span>
            <span className="block truncate text-[12px] text-[var(--muted)]">{position}</span>
          </span>
          <ChevronDown className="hidden h-4 w-4 text-[var(--muted)] sm:block" />
        </button>
        {open ? (
          <div className="absolute right-0 mt-2 w-52 overflow-hidden rounded-[12px] border border-[var(--border)] bg-[var(--surface-elevated)] py-1 shadow-[var(--shadow-hover)]">
            <Link href="/profile" onClick={() => setOpen(false)} className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-[var(--hover)]">
              <User className="h-4 w-4 text-[var(--muted)]" />
              {sq.nav.profile}
            </Link>
            {canSettings ? (
              <Link href="/settings" onClick={() => setOpen(false)} className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-[var(--hover)]">
                <Settings className="h-4 w-4 text-[var(--muted)]" />
                {sq.nav.settings}
              </Link>
            ) : null}
            <button onClick={logout} className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-[var(--hover)]">
              <LogOut className="h-4 w-4 text-[var(--muted)]" />
              {sq.nav.logout}
            </button>
          </div>
        ) : null}
      </div>
    </header>
  );
}
