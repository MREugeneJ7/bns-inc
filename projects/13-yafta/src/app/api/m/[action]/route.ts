import type { NextRequest } from "next/server";
import { getViewer, tokenFromRequest } from "@/lib/session";
import { revokeAllTokens, revokeToken, validateAccessToken } from "@/lib/oauth";
import {
  copyPreviousBudgets,
  contributeGoal,
  deleteAccount,
  deleteBudget,
  deleteCategory,
  deleteGoal,
  deleteMyAccount,
  deleteTransaction,
  duplicateTransaction,
  loadDemoData,
  safePath,
  saveAccount,
  saveBudget,
  saveCategory,
  saveGoal,
  saveSettings,
  saveTransaction,
  toggleAccountArchived,
  wipeEverything,
  type MutationResult,
} from "@/lib/mutations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MUTATIONS = {
  "transaction-save": (uid: number, fd: FormData) => saveTransaction(uid, fd),
  "transaction-delete": (uid: number, fd: FormData) => deleteTransaction(uid, fd),
  "transaction-duplicate": (uid: number, fd: FormData) => duplicateTransaction(uid, fd),
  "account-save": (uid: number, fd: FormData) => saveAccount(uid, fd),
  "account-delete": (uid: number, fd: FormData) => deleteAccount(uid, fd),
  "account-archive": (uid: number, fd: FormData) => toggleAccountArchived(uid, fd),
  "category-save": (uid: number, fd: FormData) => saveCategory(uid, fd),
  "category-delete": (uid: number, fd: FormData) => deleteCategory(uid, fd),
  "budget-save": (uid: number, fd: FormData) => saveBudget(uid, fd),
  "budget-delete": (uid: number, fd: FormData) => deleteBudget(uid, fd),
  "budget-copy": (uid: number, fd: FormData) => copyPreviousBudgets(uid, fd),
  "goal-save": (uid: number, fd: FormData) => saveGoal(uid, fd),
  "goal-contribute": (uid: number, fd: FormData) => contributeGoal(uid, fd),
  "goal-delete": (uid: number, fd: FormData) => deleteGoal(uid, fd),
  "settings-save": (uid: number, fd: FormData) => saveSettings(uid, fd),
  "data-wipe": (uid: number, fd: FormData) => wipeEverything(uid, fd),
} as const;

type ActionName = keyof typeof MUTATIONS;

function withMessage(path: string, key: "ok" | "error", message: string) {
  const [base, query = ""] = path.split("?");
  const params = new URLSearchParams(query);
  params.delete("ok");
  params.delete("error");
  params.set(key, message);
  return `${base}?${params.toString()}`;
}

/**
 * 303 with a RELATIVE Location (proxied requests may report the wrong host) and
 * the access token appended, so the session survives the round trip without
 * cookies.
 */
function redirectTo(path: string, token: string | null) {
  const [base, query = ""] = path.split("?");
  const params = new URLSearchParams(query);
  if (token) params.set("at", token);
  const location = `${base}?${params.toString()}`;
  return new Response(null, { status: 303, headers: { Location: location } });
}

/**
 * Plain HTML form endpoint for every mutation.
 * Auth comes from the `_t` hidden field (injected client-side), the `?at=`
 * query param or an Authorization header — never from a cookie.
 */
export async function POST(request: NextRequest, context: { params: Promise<{ action: string }> }) {
  const { action } = await context.params;

  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return new Response("Cross-site submissions are blocked.", { status: 403 });
  }

  const fd = await request.formData().catch(() => null);
  if (!fd) return new Response("Petición no válida.", { status: 400 });

  const formToken = fd.get("_t");
  const token =
    (typeof formToken === "string" ? formToken : null) ??
    (await tokenFromRequest(request));

  // A presented but invalid token must NOT silently fall back to the demo user.
  if (token) {
    const info = await validateAccessToken(token);
    if (!info || info.isDemo) {
      const back = safePath(fd.get("back"), "/");
      return redirectTo(
        withMessage(back, "error", "Tu sesión ha caducado. Vuelve a entrar y repite la acción."),
        null,
      );
    }
    if (action === "logout") {
      await revokeToken(token);
      return redirectTo(withMessage("/", "ok", "Sesión cerrada. Token revocado."), null);
    }
  } else if (action === "logout") {
    return redirectTo("/", null);
  }

  // The token may come from the hidden `_t` field, so resolve the viewer from
  // the token itself rather than from request headers.
  const resolved = await resolveViewer(token);
  const back = safePath(fd.get("back"), "/");

  let result: MutationResult;
  let revokeAll = false;

  // `_u` = the account this page was rendered for. If it doesn't match the
  // resolved user, the form lost its session mid-flight: refuse instead of
  // silently mutating a different account (or the shared demo).
  const stampedUser = Number(fd.get("_u"));
  if (Number.isInteger(stampedUser) && stampedUser > 0 && stampedUser !== resolved.userId) {
    const backPath = safePath(fd.get("back"), "/");
    return redirectTo(
      withMessage(backPath, "error", "Tu sesión no coincide con esta página (¿caducó?). No se ha cambiado nada: vuelve a entrar y repite la acción."),
      token,
    );
  }

  if (action === "account-destroy") {
    result = await deleteMyAccount(resolved.userId, resolved.isDemo);
    revokeAll = Boolean(result.redirect?.startsWith("/?adios"));
  } else if (action === "data-demo") {
    result = await loadDemoData(resolved.userId, resolved.isDemo, fd);
  } else if ((MUTATIONS as Record<string, unknown>)[action]) {
    result = await MUTATIONS[action as ActionName](resolved.userId, fd);
  } else {
    return new Response("Acción desconocida.", { status: 404 });
  }

  if (revokeAll) await revokeAllTokens(resolved.userId);

  const target = result.redirect ?? back;
  const destination = result.error
    ? withMessage(target, "error", result.error)
    : result.ok
      ? withMessage(target, "ok", result.ok)
      : target;
  return redirectTo(destination, token);
}

async function resolveViewer(token: string | null) {
  if (token) {
    const info = await validateAccessToken(token);
    if (info) return { userId: info.userId, username: info.username, isDemo: info.isDemo };
  }
  return getViewer();
}

/**
 * GET must never happen (forms use method="post"), but if some link or an old
 * cached page triggers it, answer with a friendly redirect instead of a 405
 * blank page.
 */
export async function GET(request: NextRequest, context: { params: Promise<{ action: string }> }) {
  const { action } = await context.params;
  const back = safePath(request.nextUrl.searchParams.get("back"), "/");
  const token = request.nextUrl.searchParams.get("at");
  const hasBackParam = request.nextUrl.searchParams.has("back") || request.nextUrl.searchParams.has("id");
  if (!hasBackParam) {
    return new Response("Usa method=\"post\" para esta acción.", { status: 405 });
  }
  return redirectTo(
    withMessage(back, "error", `No se pudo completar «${action}»: el formulario se envió por GET. Inténtalo de nuevo.`),
    token,
  );
}
