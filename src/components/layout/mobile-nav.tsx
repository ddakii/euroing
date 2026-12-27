"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { visibleNav } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { sq } from "@/lib/i18n/sq";
import type { Role } from "@prisma/client";

export function MobileDrawer({ open, onClose, role }: { open: boolean; onClose: () => void; role: Role }) {
  const pathname = usePathname();
  const items = visibleNav(role);
  const main = items.filter((item) => item.group === "main");
  const admin = items.filter((item) => item.group === "admin");

  return (
    <div
      inert={!open}
      className={cn("fixed inset-0 z-40 lg:hidden", open ? "pointer-events-auto" : "pointer-events-none")}
    >
      <button
        className={cn("absolute inset-0 bg-[var(--ink)]/40 transition-opacity", open ? "opacity-100" : "opacity-0")}
        onClick={onClose}
        aria-label="Mbyll"
      />
      <div
        className={cn(
          "absolute inset-y-0 left-0 w-[300px] overflow-y-auto bg-[#102f2b] p-5 text-white transition-transform duration-300",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="mb-6 w-[160px]">
          <Logo width={160} onDark />
        </div>
        <p className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/55">
          {sq.nav.operations}
        </p>
        <nav className="space-y-1">
          {main.map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={`${item.href}-${item.label}`}
                href={item.href}
                onClick={onClose}
                className={cn(
                  "flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm",
                  active ? "bg-white/10" : "hover:bg-white/6",
                )}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        {admin.length > 0 ? (
          <>
            <p className="mb-2 mt-6 px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/55">
              {sq.nav.administration}
            </p>
            <nav className="space-y-1">
              {admin.map((item) => {
                const active = pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={`${item.href}-${item.label}`}
                    href={item.href}
                    onClick={onClose}
                    className={cn(
                      "flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm",
                      active ? "bg-white/10" : "hover:bg-white/6",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </>
        ) : null}
      </div>
    </div>
  );
}
