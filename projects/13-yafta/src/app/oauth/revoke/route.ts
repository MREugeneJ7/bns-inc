import { NextResponse, type NextRequest } from "next/server";
import { revokeToken } from "@/lib/oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** RFC 7009-style revocation: POST /oauth/revoke with token=… or Bearer. */
export async function POST(request: NextRequest) {
  const header = request.headers.get("authorization");
  const bearer = header?.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : null;

  let token = bearer;
  if (!token) {
    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      const body = (await request.json().catch(() => null)) as { token?: unknown } | null;
      if (typeof body?.token === "string") token = body.token;
    } else {
      const form = await request.formData().catch(() => null);
      const value = form?.get("token");
      if (typeof value === "string") token = value;
    }
  }
  if (!token) {
    return NextResponse.json({ error: "invalid_request", error_description: "Falta token." }, { status: 400 });
  }

  const revoked = await revokeToken(token);
  // RFC 7009: always 200, even for unknown tokens.
  return NextResponse.json({ ok: true, revoked });
}
