import type { NotificationType, Priority } from "@prisma/client";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";

export async function notify(input: {
  companyId: string;
  userId: string;
  type: NotificationType;
  priority?: Priority;
  title: string;
  body: string;
  link?: string;
  dedupeKey?: string;
  email?: { to: string; subject: string; html: string };
}) {
  const recipient = await db.user.findFirst({
    where: { id: input.userId, companyId: input.companyId, isActive: true },
    select: { mutedNotifications: true },
  });
  if (!recipient || recipient.mutedNotifications.includes(input.type)) return null;
  if (input.dedupeKey) {
    const dedupeKey = input.userId + ":" + input.dedupeKey;
    input = { ...input, dedupeKey };

    const existing = await db.notification.findUnique({
      where: { companyId_dedupeKey: { companyId: input.companyId, dedupeKey } },
    });
    if (existing) return existing;
  }

  const notification = await db.notification.create({
    data: {
      companyId: input.companyId,
      userId: input.userId,
      type: input.type,
      priority: input.priority ?? "MEDIUM",
      title: input.title,
      body: input.body,
      link: input.link,
      dedupeKey: input.dedupeKey,
    },
  });

  if (input.email) {
    await sendEmail(input.email).catch((error) => {
      console.error("[email]", error);
    });
  }

  return notification;
}

export async function notifyMany(userIds: string[], payload: Omit<Parameters<typeof notify>[0], "userId">) {
  await Promise.all(userIds.map((userId) => notify({ ...payload, userId })));
}
