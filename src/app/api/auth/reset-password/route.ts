import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { resetSchema } from "@/lib/validations/auth";
import { hashPassword, hashToken } from "@/lib/auth/password";
import { handleError, fail, ok } from "@/lib/api";
import { writeAudit } from "@/lib/audit";

export async function POST(request: NextRequest) {
  try {
    const body = resetSchema.parse(await request.json());
    const record = await db.passwordResetToken.findUnique({
      where: { tokenHash: hashToken(body.token) },
      include: { user: true },
    });

    if (!record || record.usedAt || record.expiresAt < new Date()) {
      return fail("Lidhja e rivendosjes është e pavlefshme ose ka skaduar.", 400, "INVALID_TOKEN");
    }

    await db.$transaction([
      db.user.update({
        where: { id: record.userId },
        data: { passwordHash: await hashPassword(body.password) },
      }),
      db.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      db.session.deleteMany({ where: { userId: record.userId } }),
    ]);

    await writeAudit({
      companyId: record.user.companyId,
      userId: record.userId,
      action: "auth.password_reset",
      entity: "User",
      entityId: record.userId,
    });

    return ok({ success: true });
  } catch (error) {
    return handleError(error);
  }
}
