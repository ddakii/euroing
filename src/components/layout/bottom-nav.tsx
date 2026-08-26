"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { EMPLOYEE_BOTTOM_NAV } from "@/lib/nav";
import { cn } from "@/lib/utils";

export function EmployeeBottomNav({ unread }: { unread: number }) {
  const pathname = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[color-mix(in_srgb,var(--surface)_92%,transparent)] px-2 py-2 backdrop-blur-md lg:hidden">
      <div className="grid grid-cols-5 gap-1">
        {EMPLOYEE_BOTTOM_NAV.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "relative flex flex-col items-center rounded-[10px] px-1 py-2 text-[11px] font-medium transition-colors",
                active ? "bg-[var(--soft)] text-[var(--primary)]" : "text-[var(--muted)]",
              )}
            >
              <Icon className="mb-1 h-5 w-5" />
              {item.label}
              {item.href === "/notifications" && unread > 0 ? (
                <span className="absolute right-3 top-1 h-2 w-2 rounded-full bg-[var(--primary)]" />
              ) : null}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
