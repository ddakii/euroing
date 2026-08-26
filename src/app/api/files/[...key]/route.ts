import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { fail, handleError } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { documentVisibility } from "@/server/scope";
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
        where: { companyId: user.companyId, fileKey },
        select: { id: true },
      })) ??
      (await db.timeOffRequest.findFirst({
        where: { companyId: user.companyId, attachmentKey: fileKey },
        select: { id: true },
      })) ??
      (await db.generalRequest.findFirst({
        where: { companyId: user.companyId, attachmentKey: fileKey },
        select: { id: true },
      })) ??
      (await db.payment.findFirst({
        where: { companyId: user.companyId, statementKey: fileKey },
        select: { id: true },
      })) ??
      (await db.vehicleMaintenance.findFirst({
        where: { companyId: user.companyId, invoiceKey: fileKey },
        select: { id: true },
      }));

    if (!allowed) return fail("Nuk u gjet.", 404, "NOT_FOUND");

    const buffer = await readStoredFile(fileKey);
    const ext = path.extname(fileKey).toLowerCase();
    const mime =
      ("mimeType" in allowed && typeof allowed.mimeType === "string" && allowed.mimeType) ||
      MIME[ext] ||
      "application/octet-stream";

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": mime,
        "Content-Disposition": `inline; filename="${path.basename(fileKey)}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
