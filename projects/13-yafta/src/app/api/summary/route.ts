import type { NextRequest } from "next/server";
import { getAccounts, getBudgets, getCategoryBreakdown, getMonthSummary, getSettings, getTransactions } from "@/lib/queries";
import { monthLabel, monthRange, parseMonthKey } from "@/lib/format";
import { getViewer } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const viewer = await getViewer();
    const uid = viewer.userId;
    const month = parseMonthKey(request.nextUrl.searchParams.get("m"));
    const { from, to } = monthRange(month);
    const [settings, summary, categories, accounts, budgets, recent] = await Promise.all([
      getSettings(uid),
      getMonthSummary(uid, month),
      getCategoryBreakdown(uid, from, to, "expense"),
      getAccounts(uid),
      getBudgets(uid, month),
      getTransactions(uid, { month, limit: 10 }),
    ]);
    return Response.json({
      ok: true,
      viewer: { username: viewer.username, demo: viewer.isDemo },
      month,
      label: monthLabel(month, settings.locale),
      currency: settings.currency,
      locale: settings.locale,
      summary,
      categories,
      accounts,
      budgets,
      recentTransactions: recent,
    });
  } catch (error) {
    return Response.json({ ok: false, error: error instanceof Error ? error.message : "unknown" }, { status: 500 });
  }
}
