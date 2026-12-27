import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { forgotSchema } from "@/lib/validations/auth";
import { hashToken, randomToken } from "@/lib/auth/password";
import { sendEmail, emailLayout } from "@/lib/email";
import { env } from "@/lib/env";
import { rateLimit } from "@/lib/auth/rate-limit";
import { handleError, ok } from "@/lib/api";
import { sq } from "@/lib/i18n/sq";

export async function POST(request: NextRequest) {
  try {
    const body = forgotSchema.parse(await request.json());
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    const limited = rateLimit(`forgot:${ip}`, 5, 15 * 60_000);
    if (!limited.ok) {
      return ok({ sent: true });
    }

    const matches = await db.user.findMany({
      take: 2,
      where: {
        ...(body.company ? { company: { slug: body.company } } : {}),
        email: { equals: body.email, mode: "insensitive" },
        isActive: true,
      },
    });
    const user = matches.length === 1 ? matches[0] : null;

    if (user) {
      const token = randomToken(32);
      await db.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash: hashToken(token),
          expiresAt: new Date(Date.now() + 60 * 60_000),
        },
      });
      const link = `${env.NEXT_PUBLIC_APP_URL}/reset-password?token=${token}`;
      await sendEmail({
        to: user.email,
        subject: "Rivendosja e fjalëkalimit · Ekipix",
        html: emailLayout(
          "Rivendosni fjalëkalimin",
          `Kërkesa për rivendosje u pranua. Hapni këtë lidhje brenda 60 minutave: <a href="${link}">${link}</a>`,
        ),
      });
    }

    return ok({ message: sq.auth.resetHint });
  } catch (error) {
    return handleError(error);
  }
}
