import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_AUTHENTICATED_ROUTE, ROUTES, SESSION_COOKIE_NAME } from "@/lib/constants";

const PROTECTED_PREFIXES = [ROUTES.documents, "/chat"];
const AUTH_PAGES: string[] = [ROUTES.login, ROUTES.signup];

function isProtected(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

// Optimistic redirects based only on whether a session cookie exists. This is UX, not security:
// the backend verifies the session on every API call, and SessionGate handles a stale cookie
// (the backend clears it on a 401, so this can't loop).
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasSession = request.cookies.has(SESSION_COOKIE_NAME);

  if (!hasSession && isProtected(pathname)) {
    const loginUrl = new URL(ROUTES.login, request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (hasSession && AUTH_PAGES.includes(pathname)) {
    return NextResponse.redirect(new URL(DEFAULT_AUTHENTICATED_ROUTE, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/documents/:path*", "/chat/:path*", "/login", "/signup"],
};
