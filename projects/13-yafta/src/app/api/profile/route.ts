import type { NextRequest } from "next/server";
import { parseMonthKey } from "@/lib/format";
import { buildFinancialProfile } from "@/lib/profiler";
import { getViewer } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const viewer = await getViewer();
    const month = parseMonthKey(request.nextUrl.searchParams.get("m"));
    const profile = await buildFinancialProfile(viewer.userId, month);
    const { sorted: _omitSorted, ...tickets } = profile.tickets;
    void _omitSorted;
    return Response.json({
      ok: true,
      viewer: { username: viewer.username, demo: viewer.isDemo },
      ...profile,
      tickets,
    });
  } catch (error) {
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : "unknown" },
      { status: 500 },
    );
  }
}
