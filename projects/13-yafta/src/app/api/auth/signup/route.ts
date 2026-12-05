import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  RESERVED_USERNAMES,
  authFormError,
  authRedirect,
  jsonError,
  normalizeUsername,
  readAuthBody,
  rejectCrossSite,
} from "@/lib/auth-helpers";
import { hashPassword } from "@/lib/password";
import { issueTokens } from "@/lib/oauth";
import { seedStarterData } from "@/lib/seed";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Creates the account (Argon2id 1 GiB + ChaCha20-sealed hash) and its starter
 * data, then issues the OAuth2 tokens (password grant semantics).
 * Accepts JSON or a plain HTML form POST — the latter works with no JS at all.
 */
export async function POST(request: NextRequest) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;

  const body = await readAuthBody(request);
  if (!body) return jsonError("Petición no válida.", 400);
  const { wantsRedirect } = body;

  const username = normalizeUsername(body.username);
  const password = body.password;
  const displayName = body.displayName.trim().slice(0, 40);

  const fail = (message: string) =>
    wantsRedirect ? authFormError("/registro", message) : jsonError(message, 400);

  if (!username) {
    return fail("El usuario debe tener 3–32 caracteres: letras, números, punto, guion o guion bajo.");
  }
  if (RESERVED_USERNAMES.has(username)) return fail("Ese nombre está reservado. Prueba otro.");
  if (password.length < 8) return fail("La contraseña necesita al menos 8 caracteres.");
  if (password.length > 256) return fail("Esa contraseña es más larga que mi paciencia (máx. 256).");

  const existing = await db.select({ id: users.id }).from(users).where(eq(users.username, username)).limit(1);
  if (existing[0]) return fail("Ese usuario ya existe. ¿Querías entrar?");

  // 1 GiB of RAM, ~5 seconds, then sealed with ChaCha20-Poly1305.
  const { sealed, receipt } = await hashPassword(password, username);

  let created: { id: number } | undefined;
  try {
    [created] = await db
      .insert(users)
      .values({ username, passwordSealed: sealed, lastLoginAt: new Date() })
      .returning({ id: users.id });
  } catch {
    return fail("Ese usuario ya existe. ¿Querías entrar?");
  }
  if (!created) return fail("No se pudo crear la cuenta.");

  await seedStarterData(created.id, displayName || username);
  const tokens = await issueTokens(created.id);

  if (wantsRedirect) {
    return authRedirect("/", tokens.accessToken, { hola: "1" });
  }
  return NextResponse.json({ ok: true, user: { id: created.id, username }, receipt, ...tokensShape(tokens) });
}

function tokensShape(tokens: Awaited<ReturnType<typeof issueTokens>>) {
  return {
    access_token: tokens.accessToken,
    token_type: tokens.tokenType,
    expires_in: tokens.expiresIn,
    refresh_token: tokens.refreshToken,
    scope: tokens.scope,
  };
}
