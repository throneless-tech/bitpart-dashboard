import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { availableLocales } from "@/app/_i18n/locales";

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

  // the website passes its language along, e.g. /login?lang=fr
  const lang = request.nextUrl.searchParams.get("lang");
  const locale = lang && availableLocales().includes(lang) ? lang : null;
  if (locale) {
    request.cookies.set("locale", locale);
  }

  const headers = new Headers(request.headers);
  headers.set("x-url", `${pathname}${search}`);

  const response = NextResponse.next({ request: { headers } });
  if (locale) {
    response.cookies.set("locale", locale, {
      path: "/",
      sameSite: "lax",
      maxAge: 31536000,
    });
  }
  return response;
}

// Read more: https://nextjs.org/docs/app/building-your-application/routing/middleware#matcher
export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
