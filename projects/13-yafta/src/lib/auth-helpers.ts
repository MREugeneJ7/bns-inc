import { NextResponse, type NextRequest } from "next/server";

export const RESERVED_USERNAMES = new Set([
  "demo",
  "admin",
  "root",
  "yafta",
  "api",
  "system",
  "null",
  "undefined",
]);

/** Lower-cases and validates: 3–32 chars, letters, digits, dot, dash, underscore. */
export function normalizeUsername(value: unknown) {
  if (typeof value !== "string") return null;
  const v = value.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9_.-]{2,31}$/.test(v) ? v : null;
}

/** Browsers tell us when a request comes from another site; refuse those. */
export function rejectCrossSite(request: NextRequest) {
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return NextResponse.json({ ok: false, error: "Petición cruzada bloqueada." }, { status: 403 });
  }
  return null;
}

export function jsonError(message: string, status: number, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ ok: false, error: message, ...extra }, { status });
}

export type AuthBody = {
  username: string;
  password: string;
  displayName: string;
  /** true when the request came from a plain HTML form (no JS) */
  wantsRedirect: boolean;
};

/**
 * Accepts both JSON (the fancy spinner flow) and multipart/urlencoded (plain
 * HTML form POST, works with zero JavaScript).
 */
export async function readAuthBody(request: NextRequest): Promise<AuthBody | null> {
  const contentType = request.headers.get("content-type") ?? "";
  const wantsRedirect = !contentType.includes("application/json");
  if (contentType.includes("application/json")) {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) return null;
    return {
      username: typeof body.username === "string" ? body.username : "",
      password: typeof body.password === "string" ? body.password : "",
      displayName: typeof body.displayName === "string" ? body.displayName : "",
      wantsRedirect,
    };
  }
  const form = await request.formData().catch(() => null);
  if (!form) return null;
  return {
    username: typeof form.get("username") === "string" ? (form.get("username") as string) : "",
    password: typeof form.get("password") === "string" ? (form.get("password") as string) : "",
    displayName: typeof form.get("displayName") === "string" ? (form.get("displayName") as string) : "",
    wantsRedirect,
  };
}

/** 303 to a relative location with the access token in the URL (no cookies). */
export function authRedirect(path: string, token: string, extra: Record<string, string> = {}) {
  const [base, query = ""] = path.split("?");
  const params = new URLSearchParams(query);
  params.set("at", token);
  for (const [key, value] of Object.entries(extra)) params.set(key, value);
  return new Response(null, { status: 303, headers: { Location: `${base}?${params.toString()}` } });
}

export function authFormError(path: string, message: string) {
  const params = new URLSearchParams({ error: message });
  return new Response(null, { status: 303, headers: { Location: `${path}?${params.toString()}` } });
}
