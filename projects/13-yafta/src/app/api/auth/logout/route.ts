import { NextResponse, type NextRequest } from "next/server";
import { revokeToken } from "@/lib/oauth";
import { tokenFromRequest } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Revokes the presented OAuth2 token (Bearer or ?at=). No cookies involved. */
export async function POST(request: NextRequest) {
  const token = await tokenFromRequest(request);
  if (token) await revokeToken(token);

  const wantsJson = (request.headers.get("accept") ?? "").includes("application/json");
  if (wantsJson) return NextResponse.json({ ok: true });

  // Relative Location: never rebuild an absolute URL from the (possibly proxied) request.
  return new NextResponse(null, { status: 303, headers: { Location: "/" } });
}
