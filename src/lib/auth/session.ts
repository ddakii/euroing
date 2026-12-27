import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { hashToken, randomToken } from "@/lib/auth/password";
import { SESSION_COOKIE } from "@/lib/auth/constants";
import type { Role } from "@prisma/client";

export { SESSION_COOKIE };

export type AuthUser = {
  id: string;
  companyId: string;
  email: string;
  role: Role;
  isActive: boolean;
  employeeId: string | null;
  firstName: string;
  lastName: string;
  position: string;
  photoUrl: string | null;
  companyName: string;
  timezone: string;
  currency: string;
  dateFormat: string;
};

export async function createSession(userId: string, remember: boolean, ip?: string, userAgent?: string) {
  const token = randomToken(32);
  const days = remember ? 30 : 7;
  const expiresAt = new Date(Date.now() + days * 86_400_000);

  await db.session.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt,
      ip,
      userAgent,
    },
  });

  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
  jar.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", expires: new Date(0) });
}

export async function getSessionUser(): Promise<AuthUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      user: {
        include: {
          employee: true,
          company: true,
        },
      },
    },
  });

  if (!session || session.expiresAt < new Date()) {
    if (session) {
      await db.session.delete({ where: { id: session.id } }).catch(() => undefined);
    }
    try {
      jar.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", expires: new Date(0) });
    } catch {
      // Cookie can only be cleared from a Server Action / Route Handler in some Next versions.
    }
    return null;
  }

  if (!session.user.isActive) return null;

  const employee = session.user.employee;
  if (employee && employee.companyId !== session.user.companyId) return null;
  return {
    id: session.user.id,
    companyId: session.user.companyId,
    email: session.user.email,
    role: session.user.role,
    isActive: session.user.isActive,
    employeeId: employee?.id ?? null,
    firstName: employee?.firstName ?? "Përdorues",
    lastName: employee?.lastName ?? "",
    position: employee?.position ?? session.user.role,
    photoUrl: employee?.photoUrl ?? null,
    companyName: session.user.company.name,
    timezone: session.user.company.timezone,
    currency: session.user.company.currency,
    dateFormat: session.user.company.dateFormat,
  };
}

export async function requireUser() {
  const user = await getSessionUser();
  if (!user) throw new Error("UNAUTHORIZED");
  return user;
}

export function cookieHasSession(cookieHeader: string | null) {
  if (!cookieHeader) return false;
  return cookieHeader.split(";").some((part) => part.trim().startsWith(`${SESSION_COOKIE}=`));
}

export function getAppUrl() {
  return env.NEXT_PUBLIC_APP_URL;
}
