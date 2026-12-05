import { NextResponse, type NextRequest } from "next/server";
import { validateAccessToken } from "@/lib/oauth";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const header = request.headers.get("authorization");
  const bearer = header?.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : null;

  if (bearer) {
    const info = await validateAccessToken(bearer);
    if (!info || info.isDemo) {
      return NextResponse.json({ user: null }, { headers: { "cache-control": "no-store" } });
    }
    return NextResponse.json(
      { user: { id: info.userId, username: info.username, scope: info.scope, expires_at: info.expiresAt } },
      { headers: { "cache-control": "no-store" } },
    );
  }

  const user = await getSessionUser();
  return NextResponse.json(
    { user: user ? { id: user.userId, username: user.username, expires_at: user.token?.expiresAt ?? null } : null },
    { headers: { "cache-control": "no-store" } },
  );
}
