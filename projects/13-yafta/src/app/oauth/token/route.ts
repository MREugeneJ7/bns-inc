import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { verifyPassword } from "@/lib/password";
import {
  OAUTH_CLIENT_ID,
  exchangeAuthorizationCode,
  issueTokens,
  refreshTokens,
} from "@/lib/oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type GrantParams = {
  grantType: string;
  username: string;
  password: string;
  refreshToken: string;
  code: string;
  clientId: string;
  redirectUri: string | null;
};

function errorResponse(error: string, description: string, status = 400) {
  return NextResponse.json({ error, error_description: description }, { status });
}

async function readParams(request: NextRequest): Promise<Record<string, string> | null> {
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) return null;
    return Object.fromEntries(
      Object.entries(body).map(([key, value]) => [key, typeof value === "string" ? value : ""]),
    );
  }
  const form = await request.formData().catch(() => null);
  if (!form) return null;
  return Object.fromEntries(
    Array.from(form.entries()).map(([key, value]) => [key, typeof value === "string" ? value : ""]),
  );
}

/**
 * Homemade OAuth2 token endpoint.
 * Supported grants: password (ROPC), refresh_token, authorization_code.
 */
export async function POST(request: NextRequest) {
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return errorResponse("access_denied", "Petición cruzada bloqueada.", 403);
  }

  const raw = await readParams(request);
  if (!raw) return errorResponse("invalid_request", "Petición no válida.", 400);

  const params: GrantParams = {
    grantType: raw.grant_type ?? "",
    username: (raw.username ?? "").trim().toLowerCase(),
    password: raw.password ?? "",
    refreshToken: raw.refresh_token ?? "",
    code: raw.code ?? "",
    clientId: raw.client_id || OAUTH_CLIENT_ID,
    redirectUri: raw.redirect_uri ?? null,
  };

  if (params.clientId !== OAUTH_CLIENT_ID) {
    return errorResponse("invalid_client", `Client desconocido: ${params.clientId}`);
  }

  if (params.grantType === "refresh_token") {
    if (!params.refreshToken) {
      return errorResponse("invalid_request", "Falta refresh_token.");
    }
    const pair = await refreshTokens(params.refreshToken);
    if (!pair) return errorResponse("invalid_grant", "Refresh token no válido o revocado.", 401);
    return NextResponse.json({
      access_token: pair.accessToken,
      token_type: pair.tokenType,
      expires_in: pair.expiresIn,
      refresh_token: pair.refreshToken,
      scope: pair.scope,
    });
  }

  if (params.grantType === "authorization_code") {
    if (!params.code) return errorResponse("invalid_request", "Falta code.");
    const exchanged = await exchangeAuthorizationCode(params.code, params.clientId, params.redirectUri);
    if (!exchanged) return errorResponse("invalid_grant", "Código no válido, usado o caducado.", 401);
    const pair = await issueTokens(exchanged.userId);
    return NextResponse.json({
      access_token: pair.accessToken,
      token_type: pair.tokenType,
      expires_in: pair.expiresIn,
      refresh_token: pair.refreshToken,
      scope: pair.scope,
    });
  }

  if (params.grantType === "password") {
    if (!params.username || !params.password) {
      return errorResponse("invalid_request", "Faltan username o password.");
    }
    if (params.password.length > 256) {
      return errorResponse("invalid_grant", "Contraseña demasiado larga.", 401);
    }
    const found = await db
      .select({
        id: users.id,
        username: users.username,
        passwordSealed: users.passwordSealed,
        isDemo: users.isDemo,
      })
      .from(users)
      .where(eq(users.username, params.username))
      .limit(1);
    const user = found[0] && !found[0].isDemo ? found[0] : null;

    // Always pays the full 1 GiB / ~5 s Argon2id price, even for unknown users.
    const { ok } = await verifyPassword(user?.passwordSealed ?? null, params.password, params.username);
    if (!user || !ok) {
      return errorResponse("invalid_grant", "Usuario o contraseña incorrectos.", 401);
    }

    await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
    const pair = await issueTokens(user.id);
    return NextResponse.json({
      access_token: pair.accessToken,
      token_type: pair.tokenType,
      expires_in: pair.expiresIn,
      refresh_token: pair.refreshToken,
      scope: pair.scope,
    });
  }

  return errorResponse("unsupported_grant_type", `Grant no soportado: ${params.grantType}`);
}
