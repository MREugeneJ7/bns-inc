import { NextResponse, type NextRequest } from "next/server";

function tokenFromReferer(request: NextRequest): string | null {
  const referer = request.headers.get("referer");
  if (!referer) return null;
  try {
    return new URL(referer).searchParams.get("at");
  } catch {
    return null;
  }
}

/**
 * Cookie-free session: the OAuth2 access token travels in the URL as `?at=…`
 * (AppLink makes every navigation self-authenticating) and this middleware
 * turns it into a request header so server components and route handlers can
 * read it. We also accept an existing `x-yafta-token` and the previous page's
 * `at` from the Referer, so a proxy that drops custom headers can never
 * silently render the demo.
 */
export function middleware(request: NextRequest) {
  const auth = request.headers.get("authorization");
  const bearer = auth?.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : null;

  const token =
    request.nextUrl.searchParams.get("at") ??
    bearer ??
    request.headers.get("x-yafta-token") ??
    tokenFromReferer(request);

  if (!token) return NextResponse.next();

  const headers = new Headers(request.headers);
  headers.set("x-yafta-token", token);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|ico|webp|woff2?)$).*)"],
};
