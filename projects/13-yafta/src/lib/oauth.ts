import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "../db";
import { oauthCodes, oauthTokens, users } from "../db/schema";

export const OAUTH_CLIENT_ID = "yafta-web";
export const OAUTH_SCOPE = "finances";

export const ACCESS_TOKEN_TTL_SECONDS = 60 * 60 * 12; // 12 h
export const REFRESH_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days
const CODE_TTL_SECONDS = 60;

/** Opaque 256-bit bearer token, base64url (OAuth2 style). */
export function newToken() {
  return randomBytes(32).toString("base64url");
}

export function hashToken(raw: string) {
  return createHash("sha256").update(raw).digest("hex");
}

export type TokenPair = {
  accessToken: string;
  refreshToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  scope: string;
  accessTokenExpiresAt: Date;
};

async function insertToken(userId: number, kind: "access" | "refresh", ttlSeconds: number) {
  const raw = newToken();
  const expiresAt = new Date(Date.now() + ttlSeconds * 1000);
  await db.insert(oauthTokens).values({
    userId,
    tokenHash: hashToken(raw),
    kind,
    clientId: OAUTH_CLIENT_ID,
    scope: OAUTH_SCOPE,
    expiresAt,
  });
  return { raw, expiresAt };
}

/** Issues a fresh access + refresh pair for a user (never the demo user). */
export async function issueTokens(userId: number): Promise<TokenPair> {
  const access = await insertToken(userId, "access", ACCESS_TOKEN_TTL_SECONDS);
  const refresh = await insertToken(userId, "refresh", REFRESH_TOKEN_TTL_SECONDS);
  return {
    accessToken: access.raw,
    refreshToken: refresh.raw,
    tokenType: "Bearer",
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    scope: OAUTH_SCOPE,
    accessTokenExpiresAt: access.expiresAt,
  };
}

export type AccessTokenInfo = {
  userId: number;
  username: string;
  isDemo: boolean;
  tokenId: number;
  expiresAt: Date;
  scope: string;
  clientId: string;
};

/** Validates a bearer access token against the DB. */
export async function validateAccessToken(raw: string | null | undefined): Promise<AccessTokenInfo | null> {
  if (!raw) return null;
  const found = await db
    .select({
      id: oauthTokens.id,
      userId: oauthTokens.userId,
      expiresAt: oauthTokens.expiresAt,
      scope: oauthTokens.scope,
      clientId: oauthTokens.clientId,
      username: users.username,
      isDemo: users.isDemo,
    })
    .from(oauthTokens)
    .innerJoin(users, eq(users.id, oauthTokens.userId))
    .where(
      and(
        eq(oauthTokens.tokenHash, hashToken(raw)),
        eq(oauthTokens.kind, "access"),
        isNull(oauthTokens.revokedAt),
        gt(oauthTokens.expiresAt, new Date()),
      ),
    )
    .limit(1);
  const row = found[0];
  if (!row) return null;
  return {
    userId: row.userId,
    username: row.username,
    isDemo: row.isDemo,
    tokenId: row.id,
    expiresAt: row.expiresAt,
    scope: row.scope,
    clientId: row.clientId,
  };
}

/** Rotates a refresh token: old one is revoked, new pair issued. */
export async function refreshTokens(rawRefresh: string): Promise<TokenPair | null> {
  const found = await db
    .select({ id: oauthTokens.id, userId: oauthTokens.userId })
    .from(oauthTokens)
    .where(
      and(
        eq(oauthTokens.tokenHash, hashToken(rawRefresh)),
        eq(oauthTokens.kind, "refresh"),
        isNull(oauthTokens.revokedAt),
        gt(oauthTokens.expiresAt, new Date()),
      ),
    )
    .limit(1);
  const row = found[0];
  if (!row) return null;
  await db.update(oauthTokens).set({ revokedAt: new Date() }).where(eq(oauthTokens.id, row.id));
  return issueTokens(row.userId);
}

/** Revokes a token (access or refresh) by its raw value. */
export async function revokeToken(raw: string): Promise<boolean> {
  const updated = await db
    .update(oauthTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(oauthTokens.tokenHash, hashToken(raw)), isNull(oauthTokens.revokedAt)))
    .returning({ id: oauthTokens.id });
  return updated.length > 0;
}

/** Revokes every live token of a user (used by logout / delete account). */
export async function revokeAllTokens(userId: number) {
  await db
    .update(oauthTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(oauthTokens.userId, userId), isNull(oauthTokens.revokedAt)));
}

/* --------------------------- authorization code grant --------------------------- */

export async function createAuthorizationCode(userId: number, redirectUri: string | null) {
  const raw = newToken();
  await db.insert(oauthCodes).values({
    codeHash: hashToken(raw),
    userId,
    clientId: OAUTH_CLIENT_ID,
    redirectUri,
    scope: OAUTH_SCOPE,
    expiresAt: new Date(Date.now() + CODE_TTL_SECONDS * 1000),
  });
  return raw;
}

export async function exchangeAuthorizationCode(
  rawCode: string,
  clientId: string,
  redirectUri: string | null,
): Promise<{ userId: number } | null> {
  const found = await db
    .select({ id: oauthCodes.id, userId: oauthCodes.userId, expiresAt: oauthCodes.expiresAt, redirectUri: oauthCodes.redirectUri, clientId: oauthCodes.clientId })
    .from(oauthCodes)
    .where(eq(oauthCodes.codeHash, hashToken(rawCode)))
    .limit(1);
  const row = found[0];
  if (!row || row.expiresAt.getTime() < Date.now()) return null;
  if (row.clientId !== clientId) return null;
  if ((row.redirectUri ?? null) !== (redirectUri ?? null)) return null;
  // Codes are single-use: burn it.
  await db.delete(oauthCodes).where(eq(oauthCodes.id, row.id));
  return { userId: row.userId };
}
