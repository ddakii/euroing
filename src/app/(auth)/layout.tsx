import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { sq } from "@/lib/i18n/sq";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[var(--bg)] lg:grid lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-[#103c37] px-12 py-12 text-white lg:flex lg:flex-col lg:justify-between">
        <svg aria-hidden="true" className="absolute right-0 top-1/4 w-2/3 text-[#abf4cd]/15" viewBox="0 0 260 140">
          <path
            fill="currentColor"
            d="M0 40 40 0H260L220 40ZM0 90 40 50H130L90 90ZM110 90 150 50H260L220 90ZM0 140 40 100H260L220 140Z"
          />
        </svg>
        <div className="relative w-[220px]">
          <Logo width={220} priority onDark />
        </div>
        <div className="relative max-w-md">
          <p className="text-[13px] font-medium uppercase tracking-[0.18em] text-white/70">{sq.appName}</p>
          <h2 className="mt-4 text-[36px] font-semibold leading-[1.1] tracking-[-0.04em]">
            Ekipi, koha dhe puna në një vend.
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-white/80">{sq.tagline}</p>
        </div>
        <p className="relative text-sm text-white/60">© {new Date().getFullYear()} Ekipix</p>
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
