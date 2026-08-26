import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/constants";

const PUBLIC_PATHS = ["/login", "/forgot-password", "/reset-password"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);
  const isPublic = PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
  const isAuthApi = pathname.startsWith("/api/auth");
  const isCron = pathname.startsWith("/api/cron");
  const isAsset =
    pathname.startsWith("/logo") ||
    pathname.startsWith("/euroing") ||
    pathname === "/favicon.ico" ||
    pathname === "/icon.png";

  if (isAuthApi || isCron || isAsset) {
    return NextResponse.next();
  }

  if (!hasSession && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.png|euroing-).*)"],
};
