import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";

export default async function ProfilePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!user.employeeId) redirect("/");
  redirect(`/employees/${user.employeeId}`);
}
