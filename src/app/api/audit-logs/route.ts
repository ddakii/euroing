import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { handleError, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "audit.view");
    const { searchParams } = request.nextUrl;
    const q = searchParams.get("q")?.trim() ?? "";
    const entity = searchParams.get("entity") ?? undefined;
    const action = searchParams.get("action") ?? undefined;
    const from = searchParams.get("from") ?? undefined;
    const to = searchParams.get("to") ?? undefined;
    const page = Math.max(1, Number(searchParams.get("page") ?? 1));
    const take = Math.min(100, Math.max(1, Number(searchParams.get("take") ?? 20)));

    const where = {
      companyId: user.companyId,
      ...(entity ? { entity } : {}),
      ...(action ? { action: { contains: action, mode: "insensitive" as const } } : {}),
      ...(from || to
        ? {
            createdAt: {
              ...(from ? { gte: new Date(from) } : {}),
              ...(to ? { lte: new Date(to) } : {}),
            },
          }
        : {}),
      ...(q
        ? {
            OR: [
              { action: { contains: q, mode: "insensitive" as const } },
              { entity: { contains: q, mode: "insensitive" as const } },
              { entityId: { contains: q, mode: "insensitive" as const } },
              { user: { email: { contains: q, mode: "insensitive" as const } } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      db.auditLog.findMany({
        where,
        include: {
          user: {
            select: { email: true, employee: { select: { firstName: true, lastName: true } } },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * take,
        take,
      }),
      db.auditLog.count({ where }),
    ]);

    return ok({ items, total, page, take });
  } catch (error) {
    return handleError(error);
  }
}
