import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { fail, handleError, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { messageCreateSchema } from "@/lib/validations/modules";
import { notify } from "@/lib/notifications";

type Ctx = { params: Promise<{ id: string }> };

async function requireParticipant(conversationId: string, userId: string, companyId: string) {
  const conversation = await db.conversation.findFirst({
    where: { id: conversationId, companyId, participants: { some: { userId } } },
    include: { participants: true },
  });
  if (!conversation) return null;
  return conversation;
}

export async function GET(_request: NextRequest, ctx: Ctx) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "messages.use");
    const { id } = await ctx.params;
    const conversation = await requireParticipant(id, user.id, user.companyId);
    if (!conversation) return fail("Nuk u gjet.", 404, "NOT_FOUND");

    const messages = await db.message.findMany({
      where: { conversationId: id },
      include: { sender: { select: { id: true, email: true, employee: { select: { firstName: true, lastName: true } } } } },
      orderBy: { createdAt: "asc" },
    });

    await db.conversationParticipant.updateMany({
      where: { conversationId: id, userId: user.id },
      data: { lastReadAt: new Date() },
    });

    return ok({
      id: conversation.id,
      subject: conversation.subject,
      messages: messages.map((m) => ({
        id: m.id,
        body: m.body,
        attachmentKey: m.attachmentKey,
        createdAt: m.createdAt,
        senderId: m.senderId,
        senderName: m.sender.employee
          ? `${m.sender.employee.firstName} ${m.sender.employee.lastName}`
          : m.sender.email,
      })),
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: NextRequest, ctx: Ctx) {
  try {
    const user = await requireUser();
    requirePermission(user.role, "messages.use");
    const { id } = await ctx.params;
    const body = messageCreateSchema.parse(await request.json());
    const conversation = await requireParticipant(id, user.id, user.companyId);
    if (!conversation) return fail("Nuk u gjet.", 404, "NOT_FOUND");

    const message = await db.message.create({
      data: {
        conversationId: id,
        senderId: user.id,
        body: body.body,
        attachmentKey: body.attachmentKey,
      },
    });

    await db.conversation.update({
      where: { id },
      data: { lastMessageAt: message.createdAt },
    });

    await Promise.all(
      conversation.participants
        .filter((p) => p.userId !== user.id)
        .map((p) =>
          notify({
            companyId: user.companyId,
            userId: p.userId,
            type: "NEW_MESSAGE",
            title: "Mesazh i ri",
            body: conversation.subject ? `${conversation.subject}: ${body.body.slice(0, 80)}` : body.body.slice(0, 80),
            link: "/messages",
          }),
        ),
    );

    return ok(message, 201);
  } catch (error) {
    return handleError(error);
  }
}
