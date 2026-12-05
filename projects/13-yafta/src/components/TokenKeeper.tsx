"use client";

import { useEffect } from "react";

const STORAGE_KEY = "yafta.oauth.v1";
const INSTALLED = "__yaftaTokenKeeperInstalled";

type Stored = { accessToken: string; refreshToken?: string; expiresAt?: number };

function readStored(): Stored | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) ?? window.sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Stored) : null;
  } catch {
    return null;
  }
}

function currentToken(): string | null {
  const fromUrl = new URLSearchParams(window.location.search).get("at");
  if (fromUrl) return fromUrl;
  return readStored()?.accessToken ?? null;
}

function withToken(href: string, token: string): string {
  const url = new URL(href, window.location.href);
  if (url.origin !== window.location.origin) return href;
  url.searchParams.set("at", token);
  return url.pathname + url.search + url.hash;
}

/**
 * Cookie-free session plumbing. The OAuth2 access token lives in
 * localStorage + sessionStorage + the URL (`?at=…`) and this component makes
 * sure it keeps flowing everywhere:
 *  - adopts `?at=…` from the address bar into storage
 *  - re-attaches it to internal links and GET/POST forms
 *  - adds an `x-yafta-token` header to every same-origin fetch (so Next.js
 *    client-side navigations stay authenticated)
 *  - keeps it in the URL after history.pushState/replaceState
 */
export function TokenKeeper() {
  useEffect(() => {
    const g = window as unknown as Record<string, unknown>;
    if (g[INSTALLED]) return;
    g[INSTALLED] = true;

    const url = new URL(window.location.href);
    const fromUrl = url.searchParams.get("at");

    if (fromUrl) {
      try {
        const existing = readStored();
        const next: Stored = { ...(existing ?? { accessToken: fromUrl }), accessToken: fromUrl };
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* storage blocked — the URL still carries the token */
      }
    } else {
      const stored = readStored();
      // Reloading a clean URL: put the token back in the address bar.
      if (stored?.accessToken) {
        url.searchParams.set("at", stored.accessToken);
        window.location.replace(url.pathname + url.search + url.hash);
        return;
      }
    }

    // --- fetch: carry the token on every same-origin request (RSC, API, …)
    const originalFetch = window.fetch.bind(window);
    window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
      try {
        const token = currentToken();
        if (token) {
          const rawUrl =
            typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
          const target = new URL(rawUrl, window.location.href);
          if (target.origin === window.location.origin) {
            if (typeof input === "string" || input instanceof URL) {
              const headers = new Headers(init?.headers);
              headers.set("x-yafta-token", token);
              return originalFetch(input, { ...init, headers });
            }
            const headers = new Headers(input.headers);
            headers.set("x-yafta-token", token);
            return originalFetch(new Request(input, { headers }), init);
          }
        }
      } catch {
        /* fall through to plain fetch */
      }
      return originalFetch(input, init);
    }) as typeof window.fetch;

    // --- history: keep ?at= in the URL after client-side navigations
    for (const key of ["pushState", "replaceState"] as const) {
      const original = history[key].bind(history) as (
        data: unknown,
        unused: string,
        nextUrl?: string | URL | null,
      ) => void;
      (history as unknown as Record<string, unknown>)[key] = (
        data: unknown,
        unused: string,
        nextUrl?: string | URL | null,
      ) => {
        if (nextUrl) {
          try {
            const target = new URL(String(nextUrl), window.location.href);
            const token = currentToken();
            if (token && target.origin === window.location.origin && !target.searchParams.has("at")) {
              target.searchParams.set("at", token);
              return original(data, unused, target.pathname + target.search + target.hash);
            }
          } catch {
            /* pass through untouched */
          }
        }
        return original(data, unused, nextUrl);
      };
    }

    // --- anchors: full-page navigations need the token in the URL
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const anchor = (event.target as HTMLElement | null)?.closest?.("a");
      if (!anchor) return;
      const raw = anchor.getAttribute("href");
      if (!raw || raw.startsWith("#") || anchor.target === "_blank" || raw.startsWith("mailto:")) return;
      if (anchor.dataset.noToken === "true") return;
      const token = currentToken();
      if (!token) return;
      anchor.setAttribute("href", withToken(raw, token));
    };

    // --- forms: GET needs `at` in the query, POST carries it as `_t` (+ `_u`)
    const onSubmit = (event: Event) => {
      const form = event.target as HTMLFormElement | null;
      if (!form || form.tagName !== "FORM") return;
      const token = currentToken();
      if (!token) return;
      const method = (form.getAttribute("method") ?? "get").toLowerCase();
      if (method === "get") {
        if (form.querySelector('input[name="at"]')) return;
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = "at";
        input.value = token;
        form.appendChild(input);
        return;
      }
      if (!form.querySelector('input[name="_t"]')) {
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = "_t";
        input.value = token;
        form.appendChild(input);
      }
      // `_u` = the account this page was rendered for. The server refuses the
      // mutation if it doesn't match the resolved user, so a form that lost its
      // token can never silently edit (or wipe) somebody else's data.
      if (!form.querySelector('input[name="_u"]')) {
        const uid =
          document.querySelector<HTMLMetaElement>('meta[name="yafta-user-id"]')?.content ??
          (() => {
            try {
              const raw =
                window.localStorage.getItem(STORAGE_KEY) ?? window.sessionStorage.getItem(STORAGE_KEY);
              return raw ? String((JSON.parse(raw) as { userId?: number }).userId ?? "") : "";
            } catch {
              return "";
            }
          })();
        if (uid) {
          const input = document.createElement("input");
          input.type = "hidden";
          input.name = "_u";
          input.value = uid;
          form.appendChild(input);
        }
      }
    };

    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", onSubmit, true);
    };
  }, []);

  return null;
}

/** Reads the active OAuth2 access token from the URL or browser storage. */
export function getCurrentToken(): string | null {
  if (typeof window === "undefined") return null;
  return currentToken();
}

/** Sign out: revoke server-side, wipe storage, drop the token from the URL. */
export async function signOut(opts: { redirect?: boolean } = {}) {
  const token = currentToken();
  if (token) {
    await fetch("/oauth/revoke", {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ token }),
    }).catch(() => null);
  }
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* noop */
  }
  if (opts.redirect !== false) {
    window.location.assign("/");
  }
}
