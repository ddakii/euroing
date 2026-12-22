import { Suspense } from "react";
import { Logo } from "@/components/brand/logo";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-[#eef4f5] text-[#14343b]">
      <header className="mx-auto flex max-w-[1000px] items-center justify-between gap-4 border-b border-[#d2e0e3] px-4 py-5 sm:px-[22px]">
        <Logo width={148} priority className="block h-auto max-w-[43vw]" />
        <span className="rounded-[7px] bg-[#e2eff1] px-2.5 py-1.5 text-center text-[11px] font-bold tracking-[0.105em] text-[#146775]">
          PORTALI I STAFIT
        </span>
      </header>
      <main className="mx-auto px-4 pb-12 pt-6 sm:px-[22px] sm:pt-9">
        <section aria-labelledby="login-title" className="mx-auto max-w-[492px] rounded-[18px] border border-[#d2e0e3] bg-white p-5 shadow-[0_14px_34px_#0f3d470d] sm:p-[34px]">
          <p className="text-[11px] font-bold tracking-[0.105em] text-[#146775]">PREZENCA NË PUNISHTE</p>
          <h1 id="login-title" className="mt-1 text-[clamp(26px,5vw,36px)] font-bold leading-[1.12] text-[#0f3d47]">Hyr në Euroing</h1>
          <p className="mt-2 text-sm text-[#4a6269]">Përdor llogarinë e stafit ose provo demon me të dhëna fiktive.</p>

          <section aria-labelledby="demo-title" className="mt-[18px] rounded-[10px] border border-[#d2e0e3] bg-[#f4fafb] p-3.5">
            <h2 id="demo-title" className="text-sm font-bold text-[#0f3d47]">Demo e portofolit</h2>
            <p className="mt-1 text-xs text-[#4a6269]">Këto të dhëna vlejnë vetëm në demo.</p>
            <dl className="mb-3 mt-2 grid gap-2 min-[440px]:grid-cols-2">
              <div><dt className="text-xs text-[#4a6269]">Email demo</dt><dd><code className="text-sm font-bold">admin@demo.test</code></dd></div>
              <div><dt className="text-xs text-[#4a6269]">Fjalëkalimi demo</dt><dd><code className="text-sm font-bold">admin123</code></dd></div>
            </dl>
            <a href="/euroing-demo.html#start" className="flex min-h-11 items-center justify-center rounded-[9px] bg-[#146775] px-3 text-center text-sm font-bold text-white hover:bg-[#0f5562] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#146775]">
              Provo demon pa shkruar
            </a>
          </section>

          <Suspense fallback={<p role="status" className="mt-5 text-sm text-[#4a6269]">Duke u ngarkuar…</p>}>
            <LoginForm />
          </Suspense>
        </section>
      </main>
    </div>
  );
}
