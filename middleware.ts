import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

// pages that need a logged in user. only checks the cookie is there; the
// pages check the session itself with auth().
const protectedPaths = [
  "/create",
  "/edit",
  "/my-bots",
  "/settings",
  "/view",
  "/manage",
];

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (protectedPaths.includes(pathname) && !getSessionCookie(request)) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }

  const headers = new Headers(request.headers);
  headers.set("x-url", `${pathname}${search}`);

  return NextResponse.next({ request: { headers } });
}

// Read more: https://nextjs.org/docs/app/building-your-application/routing/middleware#matcher
export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
