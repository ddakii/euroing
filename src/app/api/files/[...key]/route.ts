import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { fail, handleError } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import {
  employeeVisibility,
  documentVisibility,
  paymentVisibility,
  timeOffVisibility,
  requestVisibility,
} from "@/server/scope";
import { readStoredFile } from "@/lib/storage";

type Ctx = { params: Promise<{ key: string[] }> };

const MIME: Record<string, string> = {
  ".pdf": "application/pdf",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

export async function GET(_request: NextRequest, ctx: Ctx) {
  try {
    const user = await requireUser();
    const { key } = await ctx.params;
    const fileKey = key.join("/");
    if (!fileKey || fileKey.includes("..")) return fail("Nuk lejohet.", 403, "FORBIDDEN");

    const allowed =
      (await db.document.findFirst({
        where: { ...documentVisibility(user), fileKey },
        select: { id: true, mimeType: true },
      })) ??
      (await db.vehicleDocument.findFirst({
        where: { companyId: user.companyId, id: user.role === "EMPLOYEE" ? "__none__" : undefined, fileKey },
        select: { id: true },
      })) ??
      (await db.timeOffRequest.findFirst({
        where: { ...timeOffVisibility(user), attachmentKey: fileKey },
        select: { id: true },
      })) ??
      (await db.generalRequest.findFirst({
        where: { ...requestVisibility(user), attachmentKey: fileKey },
        select: { id: true },
      })) ??
      (await db.payment.findFirst({
        where: { ...paymentVisibility(user), statementKey: fileKey },
        select: { id: true },
      })) ??
      (await db.vehicleMaintenance.findFirst({
        where: {
          companyId: user.companyId,
          id: user.role === "EMPLOYEE" ? "__none__" : undefined,
          invoiceKey: fileKey,
        },
        select: { id: true },
      }));

    const taskFile =
      !allowed &&
      key.length === 2 &&
      key[0] === "private" &&
      (await db.taskComment.findFirst({
        where: { attachmentId: key[1], task: { employee: employeeVisibility(user) } },
      }));
    if (!allowed && !taskFile) return fail("Nuk u gjet.", 404, "NOT_FOUND");

    const stored = fileKey.startsWith("private/")
      ? await db.privateFile.findFirst({ where: { id: key[1], companyId: user.companyId } })
      : null;
    if (fileKey.startsWith("private/") && !stored) throw new Error("NOT_FOUND");
    const buffer = stored?.content ?? (await readStoredFile(fileKey));
    const ext = path.extname(fileKey).toLowerCase();
    const mime =
      stored?.mime ||
      (allowed && "mimeType" in allowed && typeof allowed.mimeType === "string" && allowed.mimeType) ||
      MIME[ext] ||
      "application/octet-stream";

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": mime,
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition":
          "attachment; filename*=UTF-8''" + encodeURIComponent(stored?.name ?? path.basename(fileKey)),
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
