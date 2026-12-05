import type { NextRequest } from "next/server";
import { OAUTH_CLIENT_ID, createAuthorizationCode } from "@/lib/oauth";
import { getSessionUser } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * OAuth2 authorization endpoint (first-party client, auto-approved).
 * GET /oauth/authorize?response_type=code&client_id=yafta-web&redirect_uri=…&state=…
 * Requires an active yafta session; otherwise bounces to the login page.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const responseType = params.get("response_type");
  const clientId = params.get("client_id") || OAUTH_CLIENT_ID;
  const redirectUri = params.get("redirect_uri");
  const state = params.get("state");
  const scope = params.get("scope") ?? "finances";

  if (responseType !== "code") {
    return Response.json(
      { error: "unsupported_response_type", error_description: "Solo se soporta response_type=code." },
      { status: 400 },
    );
  }
  if (clientId !== OAUTH_CLIENT_ID) {
    return Response.json({ error: "invalid_client" }, { status: 400 });
  }

  const user = await getSessionUser();
  if (!user) {
    const next = encodeURIComponent(request.nextUrl.pathname + request.nextUrl.search);
    return Response.redirect(new URL(`/entrar?siguiente=${next}`, request.url), 302);
  }

  const code = await createAuthorizationCode(user.userId, redirectUri);
  if (!redirectUri) {
    return Response.json({ code, state, scope, token_endpoint: "/oauth/token" });
  }
  const target = new URL(redirectUri, request.url);
  target.searchParams.set("code", code);
  if (state) target.searchParams.set("state", state);
  return Response.redirect(target.toString(), 302);
}
