import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { fail, handleError, ok } from "@/lib/api";
import { loginSchema } from "@/lib/validations/auth";
import { verifyPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { rateLimit } from "@/lib/auth/rate-limit";
import { writeAudit } from "@/lib/audit";
import { sq } from "@/lib/i18n/sq";

export async function POST(request: NextRequest) {
  try {
    const body = loginSchema.parse(await request.json());
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    const limited = rateLimit(`login:${ip}:${body.email.toLowerCase()}`, 8, 15 * 60_000);
    if (!limited.ok) {
      return fail("Shumë tentativa. Provoni përsëri pas disa minutash.", 429, "RATE_LIMITED");
    }

    const matches = await db.user.findMany({
      take: 2,
      where: {
        ...(body.company ? { company: { slug: body.company } } : {}),
        email: { equals: body.email, mode: "insensitive" },
      },
    });
    const user = matches.length === 1 ? matches[0] : null;

    if (!user || !(await verifyPassword(body.password, user.passwordHash))) {
      return fail(sq.auth.invalid, 401, "INVALID_CREDENTIALS");
    }

    if (!user.isActive) {
      return fail(sq.auth.inactive, 403, "INACTIVE");
    }

    await createSession(user.id, Boolean(body.remember), ip, request.headers.get("user-agent") ?? undefined);
    await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await writeAudit({
      companyId: user.companyId,
      userId: user.id,
      action: "auth.login",
      entity: "User",
      entityId: user.id,
      ip,
    });

    return ok({ role: user.role });
  } catch (error) {
    return handleError(error);
  }
}
