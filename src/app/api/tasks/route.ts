import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/auth/permissions";
import { handleError, ok } from "@/lib/api";
import { db } from "@/lib/db";
import { employeeVisibility } from "@/server/scope";
import { storeUpload } from "@/server/upload";
import { notify } from "@/lib/notifications";
const text = z.string().trim().min(1);
const input = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    project: text.max(100),
    employeeId: text,
    title: text.max(150),
    detail: z.string().max(4000),
    priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]),
    due: z.iso.date(),
  }),
  z.object({ action: z.literal("move"), id: text, stage: z.enum(["TODO", "DOING", "DONE"]) }),
  z.object({ action: z.literal("comment"), id: text, message: text.max(2000), file: z.file().optional() }),
]);
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = input.parse(Object.fromEntries(await request.formData()));
    const scope = employeeVisibility(user);
    const { companyId, id: userId } = user;
    if (body.action === "create") {
      requirePermission(user.role, "requests.approve");
      const employee = await db.employee.findFirstOrThrow({
        where: { AND: [scope, { id: body.employeeId }] },
        select: { userId: true },
      });
      const { project, title, detail, due, priority, employeeId } = body;
      const task = await db.workTask.create({
        data: { project, title, detail, due: new Date(due), priority, employeeId, creatorId: userId },
      });
      await notify({
        companyId,
        userId: employee.userId,
        type: "REQUEST_UPDATE",
        title: "Detyrë e re",
        body: title,
        link: "/tasks",
        priority,
      });
      return ok(task, 201);
    }
    const task = await db.workTask.findFirst({ where: { id: body.id, employee: scope } });
    if (!task) throw new Error("NOT_FOUND");
    if (body.action === "move")
      return ok(await db.workTask.update({ where: { id: task.id }, data: { stage: body.stage } }));
    return ok(
      await db.$transaction(async (tx) => {
        const file = body.file?.size ? await storeUpload(tx, companyId, body.file) : null;
        return tx.taskComment.create({
          data: {
            taskId: body.id,
            authorId: userId,
            author: user.firstName + " " + user.lastName,
            message: body.message,
            attachmentId: file?.id,
          },
        });
      }),
    );
  } catch (e) {
    return handleError(e);
  }
}
