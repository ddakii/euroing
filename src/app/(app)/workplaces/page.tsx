import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { isAdminRole } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/shared/page-header";
import Editor from "./editor";

export default async function Workplaces() {
  const { companyId, role } = await requireUser();
  if (!isAdminRole(role)) redirect("/");
  const sites = await db.workplace.findMany({
    where: { companyId, deletedAt: null },
    orderBy: { name: "asc" },
  });
  const employees = await db.employee.findMany({
    where: { companyId },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      employeeNumber: true,
      department: { select: { name: true } },
      workplaceId: true,
    },
    orderBy: { lastName: "asc" },
  });
  return (
    <>
      <PageHeader
        title="Lokacionet e punës"
        description={`${sites.filter((s) => s.active).length} aktive · ${employees.filter((e) => !e.workplaceId).length} punonjës pa lokacion`}
      />
      <Editor sites={sites} employees={employees} />
    </>
  );
}
