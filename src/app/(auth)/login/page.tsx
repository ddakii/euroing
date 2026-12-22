import { Suspense } from "react";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <>
      <Suspense>
        <LoginForm />
      </Suspense>
      <a
        href="/euroing-demo.html"
        className="mt-4 block rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-center text-sm font-semibold text-[var(--primary-dark)] hover:underline"
      >
        Provo demon me të dhëna fiktive
      </a>
    </>
  );
}
