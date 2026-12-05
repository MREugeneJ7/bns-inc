import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { authFormError, authRedirect, jsonError, normalizeUsername, readAuthBody, rejectCrossSite } from "@/lib/auth-helpers";
import { verifyPassword } from "@/lib/password";
import { issueTokens } from "@/lib/oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** OAuth2 password grant. Accepts JSON or a plain HTML form POST (no JS). */
export async function POST(request: NextRequest) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;

  const body = await readAuthBody(request);
  if (!body) return jsonError("Petición no válida.", 400);
  const { wantsRedirect } = body;

  const username = normalizeUsername(body.username);
  const password = body.password.slice(0, 256);

  const fail = (message: string) =>
    wantsRedirect ? authFormError("/entrar", message) : jsonError(message, 401, { error: "invalid_grant", error_description: message });

  const found = username
    ? await db
        .select({ id: users.id, username: users.username, passwordSealed: users.passwordSealed, isDemo: users.isDemo })
        .from(users)
        .where(eq(users.username, username))
        .limit(1)
    : [];
  const user = found[0] && !found[0].isDemo ? found[0] : null;

  // Always pays the full 1 GiB / ~5 s Argon2id price, even for unknown users.
  const { ok } = await verifyPassword(user?.passwordSealed ?? null, password, username ?? "nobody");
  if (!user || !ok) {
    return fail("Usuario o contraseña incorrectos. (Sí, has esperado 5 segundos para esto.)");
  }

  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
  const tokens = await issueTokens(user.id);

  if (wantsRedirect) return authRedirect("/", tokens.accessToken);
  return NextResponse.json({
    ok: true,
    user: { id: user.id, username: user.username },
    access_token: tokens.accessToken,
    token_type: tokens.tokenType,
    expires_in: tokens.expiresIn,
    refresh_token: tokens.refreshToken,
    scope: tokens.scope,
  });
}
