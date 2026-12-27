import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { fail, handleError, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { canAccessEmployee, requirePermission } from "@/lib/auth/permissions";
import { employeeUpdateSchema } from "@/lib/validations/employee";
import { writeAudit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, ctx: Ctx) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const employee = await db.employee.findFirst({
      where: { id, companyId: user.companyId },
      include: {
        user: { select: { email: true, role: true, isActive: true } },
        department: true,
        manager: { select: { id: true, firstName: true, lastName: true } },
        timeOffBalances: true,
      },
    });
    if (!employee) return fail("Nuk u gjet.", 404, "NOT_FOUND");
    if (!canAccessEmployee(user, employee)) return fail("Nuk keni të drejtë.", 403, "FORBIDDEN");
    const history = await db.auditLog.findMany({
      where: { companyId: user.companyId, entity: "Employee", entityId: id },
      select: { createdAt: true, action: true, metadata: true },
      orderBy: { createdAt: "desc" },
    });
    return ok({
      ...employee,
      canManage: (user.role === "ADMIN" && employee.user.role !== "SUPER_ADMIN") || user.role === "SUPER_ADMIN",
      history: history.map((h) => {
        const data = h.metadata as {
          from?: string;
          to?: string;
          previousDepartment?: string;
          nextDepartment?: string;
        } | null;
        return {
          createdAt: h.createdAt,
          action: h.action,
          from: data?.from,
          to: data?.to,
          department:
            data?.nextDepartment && data.previousDepartment !== data.nextDepartment
              ? "nga " + (data.previousDepartment || "—") + " në " + data.nextDepartment
              : undefined,
        };
      }),
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: NextRequest, ctx: Ctx) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "employees.manage");
    const { id } = await ctx.params;
    const body = employeeUpdateSchema.parse(await request.json());
    if (
      body.departmentId &&
      !(await db.department.findFirst({ where: { id: body.departmentId, companyId: user.companyId } }))
    )
      throw new Error("FORBIDDEN");
    if (body.managerId && !(await db.employee.findFirst({ where: { id: body.managerId, companyId: user.companyId } })))
      throw new Error("FORBIDDEN");
    const existing = await db.employee.findFirst({ where: { id, companyId: user.companyId } });
    if (!existing) return fail("Nuk u gjet.", 404, "NOT_FOUND");

    const target = await db.user.findUniqueOrThrow({ where: { id: existing.userId } });
    if (
      (target.role === "SUPER_ADMIN" && user.role !== "SUPER_ADMIN") ||
      (target.id === user.id && body.isActive === false) ||
      body.managerId === id
    )
      throw new Error("FORBIDDEN");
    const updated = await db.employee.update({
      where: { id },
      data: {
        firstName: body.firstName,
        lastName: body.lastName,
        phone: body.phone,
        position: body.position,
        departmentId: body.departmentId,
        managerId: body.managerId,
        address: body.address,
        emergencyContactName: body.emergencyContactName,
        emergencyContactPhone: body.emergencyContactPhone,
        status: body.status,
        hireDate: body.hireDate ? new Date(body.hireDate) : undefined,
        dateOfBirth: body.dateOfBirth ? new Date(body.dateOfBirth) : undefined,
      },
    });

    if (body.isActive === false) await db.session.deleteMany({ where: { userId: existing.userId } });
    if (body.isActive !== undefined) {
      await db.user.update({ where: { id: existing.userId }, data: { isActive: body.isActive } });
    }

    await writeAudit({
      companyId: user.companyId,
      userId: user.id,
      metadata: { from: existing.position, to: updated.position, departmentId: updated.departmentId },
      action: body.isActive === false ? "employee.deactivated" : "employee.updated",
      entity: "Employee",
      entityId: id,
    });
    return ok(updated);
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(request: NextRequest, ctx: Ctx) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "employees.delete");
    const { id } = await ctx.params;
    const existing = await db.employee.findFirst({ where: { id, companyId: user.companyId } });
    if (!existing) return fail("Nuk u gjet.", 404, "NOT_FOUND");

    if (existing.userId === user.id) throw new Error("FORBIDDEN");
    await db.session.deleteMany({ where: { userId: existing.userId } });
    await db.employee.update({ where: { id }, data: { status: "TERMINATED" } });
    await db.user.update({ where: { id: existing.userId }, data: { isActive: false } });
    await writeAudit({
      companyId: user.companyId,
      userId: user.id,
      action: "employee.deleted",
      entity: "Employee",
      entityId: id,
      ip: request.headers.get("x-forwarded-for"),
    });
    return ok({ success: true });
  } catch (error) {
    return handleError(error);
  }
}
