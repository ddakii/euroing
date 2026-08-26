import { Logo } from "@/components/brand/logo";
import { sq } from "@/lib/i18n/sq";
import { cn } from "@/lib/utils";

export function BrandLoader({ splash = false }: { splash?: boolean }) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-5",
        splash ? "min-h-screen bg-[var(--primary)]" : "min-h-[46vh]",
      )}
    >
      <Logo width={splash ? 240 : 176} onDark={splash} priority />
      <p className={cn("text-sm", splash ? "text-white/80" : "text-[var(--muted)]")}>{sq.common.loading}</p>
    </div>
  );
}
