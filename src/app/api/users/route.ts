import { pagination } from "@/lib/api";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { fail, handleError, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { userPatchSchema } from "@/lib/validations/modules";
import { writeAudit } from "@/lib/audit";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "users.manage");
    const { searchParams } = request.nextUrl;
    const q = searchParams.get("q")?.trim() ?? "";
    const { page, take } = pagination(searchParams);

    const where = {
      companyId: user.companyId,
      ...(q
        ? {
            OR: [
              { email: { contains: q, mode: "insensitive" as const } },
              { employee: { firstName: { contains: q, mode: "insensitive" as const } } },
              { employee: { lastName: { contains: q, mode: "insensitive" as const } } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      db.user.findMany({
        where,
        select: {
          id: true,
          email: true,
          role: true,
          isActive: true,
          lastLoginAt: true,
          createdAt: true,
          employee: { select: { id: true, firstName: true, lastName: true, employeeNumber: true, position: true } },
        },
        orderBy: { email: "asc" },
        skip: (page - 1) * take,
        take,
      }),
      db.user.count({ where }),
    ]);

    return ok({
      items: items.map((item) => ({
        ...item,
        editable: item.id !== user.id && (user.role === "SUPER_ADMIN" || item.role !== "SUPER_ADMIN"),
      })),
      total,
      page,
      take,
      superAdmin: user.role === "SUPER_ADMIN",
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "users.manage");
    const body = userPatchSchema.parse(await request.json());

    if (body.id === user.id && (body.isActive === false || (body.role && body.role !== user.role))) {
      return fail("Nuk mund ta çaktivizoni llogarinë tuaj.");
    }

    const target = await db.user.findFirst({ where: { id: body.id, companyId: user.companyId } });
    if (!target) return fail("Nuk u gjet.", 404, "NOT_FOUND");

    if (body.role === "SUPER_ADMIN" && user.role !== "SUPER_ADMIN") {
      return fail("Vetëm super administratori mund ta caktojë këtë rol.", 403, "FORBIDDEN");
    }
    if (target.role === "SUPER_ADMIN" && user.role !== "SUPER_ADMIN") {
      return fail("Nuk mund ta ndryshoni super administratorin.", 403, "FORBIDDEN");
    }

    if (body.isActive === false) await db.session.deleteMany({ where: { userId: target.id } });
    const updated = await db.user.update({
      where: { id: target.id },
      data: {
        role: body.role,
        isActive: body.isActive,
      },
      select: {
        id: true,
        email: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        employee: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    await writeAudit({
      companyId: user.companyId,
      userId: user.id,
      action: "user.updated",
      entity: "User",
      entityId: target.id,
      metadata: { role: body.role, isActive: body.isActive },
      ip: request.headers.get("x-forwarded-for"),
    });

    return ok(updated);
  } catch (error) {
    return handleError(error);
  }
}
