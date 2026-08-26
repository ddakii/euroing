import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { sq } from "@/lib/i18n/sq";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[var(--bg)] lg:grid lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-[var(--primary)] px-12 py-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute inset-0 opacity-[0.18]" style={{ backgroundImage: "radial-gradient(circle at 20% 20%, #ffffff 0, transparent 42%), linear-gradient(135deg, transparent 40%, #0f3d47 100%)" }} />
        <div className="relative w-[220px]">
          <Logo width={220} priority onDark />
        </div>
        <div className="relative max-w-md">
          <p className="text-[13px] font-medium uppercase tracking-[0.18em] text-white/70">{sq.appName}</p>
          <h2 className="mt-4 text-[40px] font-semibold leading-[1.1] tracking-[-0.04em]">
            Kontroll. Precizion. Besim.
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-white/80">{sq.tagline}</p>
        </div>
        <p className="relative text-sm text-white/60">© {new Date().getFullYear()} EUROING</p>
      </div>
      <div className="flex min-h-screen flex-col justify-center px-5 py-10 sm:px-10">
        <div className="mx-auto mb-8 w-[180px] lg:hidden">
          <Logo width={180} priority />
        </div>
        <div className="mx-auto w-full max-w-[420px]">{children}</div>
      </div>
    </div>
  );
}
