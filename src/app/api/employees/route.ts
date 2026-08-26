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
    const page = Math.max(1, Number(searchParams.get("page") ?? 1));
    const take = 20;
    const where = {
      ...employeeVisibility(user),
      ...(status ? { status: status as never } : {}),
      ...(departmentId ? { departmentId } : {}),
      ...(managerId ? { managerId } : {}),
      ...(q
        ? {
            OR: [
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

    return ok({ items, total, page, take });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "employees.manage");
    const body = employeeCreateSchema.parse(await request.json());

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
