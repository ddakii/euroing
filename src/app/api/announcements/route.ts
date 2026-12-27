import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { handleError, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { isAdminRole, requirePermission } from "@/lib/auth/permissions";
import { announcementCreateSchema } from "@/lib/validations/modules";
import { writeAudit } from "@/lib/audit";
import { notify } from "@/lib/notifications";

export async function GET() {
  try {
    const user = await requireUser();
    const now = new Date();
    const employee = user.employeeId
      ? await db.employee.findFirst({ where: { id: user.employeeId }, select: { departmentId: true } })
      : null;

    const items = await db.announcement.findMany({
      where: {
        companyId: user.companyId,
        AND: [
          { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
          ...(isAdminRole(user.role)
            ? []
            : [
                {
                  OR: [
                    { audience: "EVERYONE" as const },
                    { audience: "EMPLOYEES" as const },
                    ...(employee?.departmentId
                      ? [{ audience: "DEPARTMENT" as const, departmentId: employee.departmentId }]
                      : []),
                  ],
                },
              ]),
        ],
      },
      include: {
        author: { select: { employee: { select: { firstName: true, lastName: true } } } },
        department: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return ok({ items });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "announcements.manage");
    const body = announcementCreateSchema.parse(await request.json());
    if (
      body.departmentId &&
      !(await db.department.findFirst({ where: { id: body.departmentId, companyId: user.companyId } }))
    )
      throw new Error("FORBIDDEN");

    if (body.audience === "DEPARTMENT" && !body.departmentId) throw new Error("FORBIDDEN");
    const created = await db.announcement.create({
      data: {
        companyId: user.companyId,
        authorId: user.id,
        title: body.title,
        message: body.message,
        audience: body.audience ?? "EVERYONE",
        departmentId: body.departmentId,
        priority: body.priority ?? "MEDIUM",
        expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
      },
    });

    const recipients = await db.user.findMany({
      where: {
        companyId: user.companyId,
        isActive: true,
        ...(body.audience === "EMPLOYEES" ? { role: "EMPLOYEE" as const } : {}),
        ...(body.audience === "DEPARTMENT" && body.departmentId
          ? { employee: { departmentId: body.departmentId } }
          : {}),
      },
      select: { id: true },
    });

    await Promise.all(
      recipients
        .filter((r) => r.id !== user.id)
        .map((r) =>
          notify({
            companyId: user.companyId,
            userId: r.id,
            type: "ANNOUNCEMENT",
            title: created.title,
            body: created.message.slice(0, 180),
            link: "/",
            priority: created.priority,
          }),
        ),
    );

    await writeAudit({
      companyId: user.companyId,
      userId: user.id,
      action: "announcement.created",
      entity: "Announcement",
      entityId: created.id,
      ip: request.headers.get("x-forwarded-for"),
    });

    return ok(created, 201);
  } catch (error) {
    return handleError(error);
  }
}
