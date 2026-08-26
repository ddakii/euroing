import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { fail, handleError, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { conversationCreateSchema } from "@/lib/validations/modules";
import { writeAudit } from "@/lib/audit";
import { notify } from "@/lib/notifications";

export async function GET() {
  try {
    const user = await requireUser();
    requirePermission(user.role, "messages.use");

    const conversations = await db.conversation.findMany({
      where: {
        companyId: user.companyId,
        participants: { some: { userId: user.id } },
      },
      include: {
        participants: true,
        messages: { orderBy: { createdAt: "desc" }, take: 1 },
      },
      orderBy: { lastMessageAt: "desc" },
    });

    const userIds = [...new Set(conversations.flatMap((c) => c.participants.map((p) => p.userId)))];
    const people = await db.user.findMany({
      where: { id: { in: userIds }, companyId: user.companyId },
      select: { id: true, email: true, employee: { select: { firstName: true, lastName: true } } },
    });
    const byId = new Map(people.map((p) => [p.id, p]));

    const items = conversations.map((c) => {
      const mine = c.participants.find((p) => p.userId === user.id);
      const last = c.messages[0];
      const unread = last && (!mine?.lastReadAt || last.createdAt > mine.lastReadAt) && last.senderId !== user.id;
      return {
        id: c.id,
        subject: c.subject,
        lastMessageAt: c.lastMessageAt,
        lastMessage: last ? { body: last.body, createdAt: last.createdAt, senderId: last.senderId } : null,
        unread: Boolean(unread),
        participants: c.participants.map((p) => {
          const person = byId.get(p.userId);
          return {
            userId: p.userId,
            email: person?.email ?? "",
            firstName: person?.employee?.firstName ?? "",
            lastName: person?.employee?.lastName ?? "",
          };
        }),
      };
    });

    return ok({ items });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "messages.use");
    const body = conversationCreateSchema.parse(await request.json());

    const uniqueIds = [...new Set([user.id, ...body.participantIds])];
    const people = await db.user.findMany({
      where: { id: { in: uniqueIds }, companyId: user.companyId, isActive: true },
      select: { id: true },
    });
    if (people.length !== uniqueIds.length) return fail("Një ose më shumë pjesëmarrës nuk janë të vlefshëm.");

    const created = await db.conversation.create({
      data: {
        companyId: user.companyId,
        subject: body.subject,
        lastMessageAt: new Date(),
        participants: { create: uniqueIds.map((userId) => ({ userId })) },
        messages: {
          create: {
            senderId: user.id,
            body: body.body,
            attachmentKey: body.attachmentKey,
          },
        },
      },
    });

    await writeAudit({
      companyId: user.companyId,
      userId: user.id,
      action: "conversation.created",
      entity: "Conversation",
      entityId: created.id,
      ip: request.headers.get("x-forwarded-for"),
    });

    await Promise.all(
      uniqueIds
        .filter((id) => id !== user.id)
        .map((userId) =>
          notify({
            companyId: user.companyId,
            userId,
            type: "NEW_MESSAGE",
            title: "Mesazh i ri",
            body: body.subject ? `Bisedë e re: ${body.subject}` : "Keni një mesazh të ri.",
            link: "/messages",
          }),
        ),
    );

    return ok({ id: created.id }, 201);
  } catch (error) {
    return handleError(error);
  }
}
