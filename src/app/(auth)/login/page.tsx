import { Suspense } from "react";
import { connection } from "next/server";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  await connection();
  const demoPassword = process.env.EKIPIX_PUBLIC_EMPLOYEE_DEMO_PASSWORD;
  return (
    <>
      <Suspense>
        <LoginForm />
      </Suspense>
      {demoPassword && (
        <section aria-labelledby="demo-account" className="mt-4 rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--ink)]">
          <h2 id="demo-account" className="font-semibold">Llogaria demo për punëtorë</h2>
          <p className="mt-1 text-[var(--muted)]">Provo funksionet e punëtorit me të dhëna fiktive.</p>
          <dl className="mt-3 space-y-2">
            <div><dt className="font-medium">Email</dt><dd className="break-all"><code>employee@demo-company.com</code></dd></div>
            <div><dt className="font-medium">Fjalëkalimi</dt><dd className="break-all"><code>{demoPassword}</code></dd></div>
          </dl>
        </section>
      )}
    </>
  );
}
