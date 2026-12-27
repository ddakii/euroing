import { Suspense } from "react";
import { connection } from "next/server";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  await connection();
  const demoPassword = process.env.EKIPIX_PUBLIC_EMPLOYEE_DEMO_PASSWORD;
  return (
    <Suspense>
      <LoginForm demoPassword={demoPassword} />
    </Suspense>
  );
}
