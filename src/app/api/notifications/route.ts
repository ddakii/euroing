import { pagination } from "@/lib/api";
import { z } from "zod";
import { NotificationType } from "@prisma/client";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { handleError, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { notificationPatchSchema } from "@/lib/validations/modules";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    const { searchParams } = request.nextUrl;
    const unreadOnly = searchParams.get("unread") === "1";
    const { page, take } = pagination(searchParams);

    const where = {
      companyId: user.companyId,
      userId: user.id,
      ...(unreadOnly ? { readAt: null } : {}),
    };

    const [items, total, unread] = await Promise.all([
      db.notification.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * take,
        take,
      }),
      db.notification.count({ where }),
      db.notification.count({ where: { userId: user.id, readAt: null } }),
    ]);

    const { mutedNotifications } = await db.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { mutedNotifications: true },
    });
    return ok({ items, total, page, take, unread, mutedNotifications });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireUser();
    const data = await request.json();
    if (data?.mutedNotifications) {
      const mutedNotifications = z.array(z.enum(NotificationType)).max(12).parse(data.mutedNotifications);
      await db.user.update({ where: { id: user.id, companyId: user.companyId }, data: { mutedNotifications } });
      return ok({ mutedNotifications });
    }
    const body = notificationPatchSchema.parse(data);

    if (body.all) {
      await db.notification.updateMany({
        where: { userId: user.id, companyId: user.companyId, readAt: null },
        data: { readAt: new Date() },
      });
      return ok({ success: true });
    }

    if (body.id) {
      await db.notification.updateMany({
        where: { id: body.id, userId: user.id, companyId: user.companyId },
        data: { readAt: new Date() },
      });
    }

    return ok({ success: true });
  } catch (error) {
    return handleError(error);
  }
}
