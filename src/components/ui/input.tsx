import * as React from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "flex h-10 w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-sm text-[var(--text)] placeholder:text-[var(--muted)] transition-colors focus-visible:border-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:bg-[var(--soft)]",
        className,
      )}
      {...props}
    />
  );
}
