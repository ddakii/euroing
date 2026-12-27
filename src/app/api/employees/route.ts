import { pagination } from "@/lib/api";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { handleError, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { employeeVisibility } from "@/server/scope";
import { employeeCreateSchema } from "@/lib/validations/employee";
import { hashPassword } from "@/lib/auth/password";
import { writeAudit } from "@/lib/audit";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "employees.view");
    const { searchParams } = request.nextUrl;
    const q = searchParams.get("q")?.trim() ?? "";
    const status = searchParams.get("status") ?? undefined;
    const departmentId = searchParams.get("departmentId") ?? undefined;
    const managerId = searchParams.get("managerId") ?? undefined;
    const { page, take } = pagination(searchParams);
    const where = {
      AND: [employeeVisibility(user)],
      ...(status ? { status: z.enum(["ACTIVE", "ON_LEAVE", "INACTIVE", "TERMINATED"]).parse(status) } : {}),
      ...(departmentId ? { departmentId } : {}),
      ...(managerId ? { managerId } : {}),
      ...(q
        ? {
            OR: [
              { position: { contains: q, mode: "insensitive" as const } },
              { firstName: { contains: q, mode: "insensitive" as const } },
              { lastName: { contains: q, mode: "insensitive" as const } },
              { employeeNumber: { contains: q, mode: "insensitive" as const } },
              { phone: { contains: q, mode: "insensitive" as const } },
              { user: { email: { contains: q, mode: "insensitive" as const } } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      db.employee.findMany({
        where,
        include: {
          user: { select: { email: true, role: true, isActive: true } },
          department: true,
          manager: { select: { firstName: true, lastName: true } },
        },
        orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        skip: (page - 1) * take,
        take,
      }),
      db.employee.count({ where }),
    ]);

    return ok({
      items: items.map((e) => ({
        ...e,
        editable: user.role === "SUPER_ADMIN" || (user.role === "ADMIN" && e.user.role !== "SUPER_ADMIN"),
        self: e.userId === user.id,
      })),
      total,
      page,
      take,
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "employees.manage");
    const body = employeeCreateSchema.parse(await request.json());
    if (
      body.departmentId &&
      !(await db.department.findFirst({ where: { id: body.departmentId, companyId: user.companyId } }))
    )
      throw new Error("FORBIDDEN");
    if (body.managerId && !(await db.employee.findFirst({ where: { id: body.managerId, companyId: user.companyId } })))
      throw new Error("FORBIDDEN");

    const count = await db.employee.count({ where: { companyId: user.companyId } });
    const employeeNumber = `PUN-${String(count + 1).padStart(3, "0")}`;
    const company = await db.company.findUniqueOrThrow({ where: { id: user.companyId } });

    const created = await db.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          companyId: user.companyId,
          email: body.email.toLowerCase(),
          passwordHash: await hashPassword(body.password),
          role: body.role,
        },
      });
      const employee = await tx.employee.create({
        data: {
          companyId: user.companyId,
          userId: newUser.id,
          employeeNumber,
          firstName: body.firstName,
          lastName: body.lastName,
          phone: body.phone,
          position: body.position,
          departmentId: body.departmentId || null,
          managerId: body.managerId || null,
          hireDate: new Date(body.hireDate),
          dateOfBirth: body.dateOfBirth ? new Date(body.dateOfBirth) : null,
          address: body.address,
          emergencyContactName: body.emergencyContactName,
          emergencyContactPhone: body.emergencyContactPhone,
        },
      });
      await tx.timeOffBalance.create({
        data: {
          companyId: user.companyId,
          employeeId: employee.id,
          year: new Date().getUTCFullYear(),
          type: "VACATION",
          allowance: company.vacationAllowanceDays,
        },
      });
      return employee;
    });

    await writeAudit({
      companyId: user.companyId,
      userId: user.id,
      action: "employee.created",
      entity: "Employee",
      entityId: created.id,
      ip: request.headers.get("x-forwarded-for"),
    });

    return ok(created, 201);
  } catch (error) {
    return handleError(error);
  }
}

import { z } from "zod";
export async function PATCH(request: Request) {
  try {
    const { role, companyId, id: userId } = await requireUser();
    requirePermission(role, "employees.manage");
    const { ids, departmentId, position } = z
      .object({
        ids: z.array(z.string()).min(1).max(100),
        departmentId: z.string().min(1).optional(),
        position: z.string().trim().min(1).max(120).optional(),
      })
      .refine((v) => v.departmentId || v.position)
      .parse(await request.json());
    return ok(
      await db.$transaction(async (tx) => {
        const department = departmentId
          ? await tx.department.findFirstOrThrow({ where: { companyId, id: departmentId } })
          : null;
        const where = {
          companyId,
          id: { in: ids },
          ...(role === "SUPER_ADMIN" ? {} : { user: { role: { not: "SUPER_ADMIN" as const } } }),
        };
        const staff = await tx.employee.findMany({
          where,
          select: { id: true, position: true, department: { select: { name: true } } },
        });
        if (staff.length !== ids.length) throw new Error("FORBIDDEN");
        const changes = await tx.employee.updateMany({ where, data: { departmentId, position } });
        await tx.auditLog.createMany({
          data: staff.map((e) => ({
            companyId,
            userId,
            action: "employee.transferred",
            entity: "Employee",
            entityId: e.id,
            metadata: {
              from: e.position,
              to: position ?? e.position,
              previousDepartment: e.department?.name ?? "",
              nextDepartment: department?.name ?? e.department?.name ?? "",
              departmentId: departmentId ?? "",
            },
          })),
        });
        return changes;
      }),
    );
  } catch (e) {
    return handleError(e);
  }
}
