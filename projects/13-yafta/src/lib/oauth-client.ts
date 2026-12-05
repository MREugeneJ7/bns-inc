"use client";

/**
 * Tiny OAuth2 client: keeps the yafta-web tokens in localStorage and knows
 * how to ask /oauth/token for new ones.
 */

const STORAGE_KEY = "yafta.oauth.v1";

export type StoredTokens = {
  accessToken: string;
  refreshToken: string;
  /** epoch ms */
  expiresAt: number;
  scope: string;
  clientId: string;
};

type TokenResponse = {
  access_token: string;
  token_type: string;
  expires_in: number;
  refresh_token?: string;
  scope?: string;
};

export function saveTokens(data: TokenResponse) {
  if (typeof window === "undefined") return;
  const stored: StoredTokens = {
    accessToken: data.access_token,
    refreshToken: data.refresh_token ?? "",
    expiresAt: Date.now() + data.expires_in * 1000,
    scope: data.scope ?? "finances",
    clientId: "yafta-web",
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  } catch {
    /* private mode etc. — the cookie still works */
  }
}

export function loadTokens(): StoredTokens | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredTokens;
    if (typeof parsed?.accessToken !== "string") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearTokens() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* noop */
  }
}

export async function refreshWithStoredTokens(): Promise<boolean> {
  const stored = loadTokens();
  if (!stored?.refreshToken) return false;
  const response = await fetch("/oauth/token", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      grant_type: "refresh_token",
      refresh_token: stored.refreshToken,
      client_id: stored.clientId,
    }),
  });
  if (!response.ok) return false;
  const data = (await response.json()) as TokenResponse;
  saveTokens(data);
  return true;
}
