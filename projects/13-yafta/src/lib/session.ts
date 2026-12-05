import { headers } from "next/headers";
import { cache } from "react";
import { and, eq } from "drizzle-orm";
import { db } from "../db";
import { userSettings, users } from "../db/schema";
import { validateAccessToken } from "./oauth";
import { seedDemoData } from "./seed";

/**
 * Token sources, in order:
 *  1. `Authorization: Bearer …` (API clients)
 *  2. `x-yafta-token` set by middleware from the `?at=` URL parameter
 * No cookies. Ever.
 */
export type TokenInfo = {
  expiresAt: string;
  scope: string;
  clientId: string;
};

export type Viewer = {
  userId: number;
  username: string;
  isDemo: boolean;
  createdAt: string | null;
  lastLoginAt: string | null;
  token: TokenInfo | null;
};

export async function requestToken(): Promise<string | null> {
  const h = await headers();
  const auth = h.get("authorization");
  if (auth && auth.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim() || null;
  const injected = h.get("x-yafta-token");
  return injected ? injected.trim() || null : null;
}

export async function tokenFromRequest(request: Request): Promise<string | null> {
  const auth = request.headers.get("authorization");
  if (auth && auth.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim() || null;
  const url = new URL(request.url);
  const fromUrl = url.searchParams.get("at");
  if (fromUrl) return fromUrl;
  return request.headers.get("x-yafta-token");
}

function toViewer(
  user: { id: number; username: string; isDemo: boolean; createdAt: Date; lastLoginAt: Date | null },
  token: TokenInfo | null,
): Viewer {
  return {
    userId: user.id,
    username: user.username,
    isDemo: user.isDemo,
    createdAt: user.createdAt.toISOString(),
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    token,
  };
}

async function userFromToken(token: string | null): Promise<Viewer | null> {
  if (!token) return null;
  try {
    const info = await validateAccessToken(token);
    if (!info || info.isDemo) return null;
    const found = await db
      .select({
        id: users.id,
        username: users.username,
        isDemo: users.isDemo,
        createdAt: users.createdAt,
        lastLoginAt: users.lastLoginAt,
      })
      .from(users)
      .where(eq(users.id, info.userId))
      .limit(1);
    const user = found[0];
    if (!user || user.isDemo) return null;
    return toViewer(user, {
      expiresAt: info.expiresAt.toISOString(),
      scope: info.scope,
      clientId: info.clientId,
    });
  } catch (error) {
    console.error("[yafta] could not read session", error);
    return null;
  }
}

/** Logged-in user (validated OAuth2 token) or null. Never falls back to demo. */
export async function getSessionUser() {
  return userFromToken(await requestToken());
}

let demoViewer: Promise<Viewer> | null = null;

async function initDemo(): Promise<Viewer> {
  const find = () =>
    db
      .select({
        id: users.id,
        username: users.username,
        isDemo: users.isDemo,
        createdAt: users.createdAt,
        lastLoginAt: users.lastLoginAt,
      })
      .from(users)
      .where(and(eq(users.username, "demo"), eq(users.isDemo, true)))
      .limit(1);

  let found = await find();
  if (!found[0]) {
    await db.insert(users).values({ username: "demo", isDemo: true }).onConflictDoNothing();
    found = await find();
  }
  const demo = found[0];
  if (!demo) throw new Error("Could not create the demo user");

  await db
    .insert(userSettings)
    .values({ userId: demo.id, displayName: "Álex", seeded: false })
    .onConflictDoNothing();

  // Atomically claim the right to seed so it only ever happens once.
  const claimed = await db
    .update(userSettings)
    .set({ seeded: true })
    .where(and(eq(userSettings.userId, demo.id), eq(userSettings.seeded, false)))
    .returning({ userId: userSettings.userId });
  if (claimed.length > 0) {
    await seedDemoData(demo.id, { displayName: "Álex" });
  }

  return toViewer(demo, null);
}

export function getDemoViewer() {
  if (!demoViewer) {
    demoViewer = initDemo().catch((error) => {
      demoViewer = null;
      throw error;
    });
  }
  return demoViewer;
}

/** Current user, or the shared demo user when there is no valid bearer token. */
export const getViewer = cache(async (): Promise<Viewer> => {
  const user = await userFromToken(await requestToken());
  return user ?? getDemoViewer();
});

export type SessionStatus = {
  viewer: Viewer;
  /** A token was presented in the request (URL / header / form). */
  presented: boolean;
  /** …and it did NOT validate: expired, revoked or forged. */
  invalid: boolean;
};

/**
 * Lets the shell tell the difference between "no session → demo on purpose"
 * and "session presented but dead → do NOT silently render the demo".
 */
export const getSessionStatus = cache(async (): Promise<SessionStatus> => {
  const token = await requestToken();
  if (!token) return { viewer: await getDemoViewer(), presented: false, invalid: false };
  const user = await userFromToken(token);
  if (user) return { viewer: user, presented: true, invalid: false };
  return { viewer: await getDemoViewer(), presented: true, invalid: true };
});
