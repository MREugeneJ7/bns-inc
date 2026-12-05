import type { NextRequest } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { accounts, categories, transactions } from "@/db/schema";
import { countTransactions, getSettings, getTransactions, sumTransactions } from "@/lib/queries";
import { isISODate, parseMonthKey, todayISO } from "@/lib/format";
import { resolvePlace } from "@/lib/geo";
import { getViewer } from "@/lib/session";

export const dynamic = "force-dynamic";

function filtersFrom(params: URLSearchParams) {
  const m = params.get("m");
  return {
    month: m && m !== "todo" ? parseMonthKey(m) : null,
    from: isISODate(params.get("desde")) ? params.get("desde") : null,
    to: isISODate(params.get("hasta")) ? params.get("hasta") : null,
    type: params.get("type"),
    categoryId: Number(params.get("cat")) || null,
    accountId: Number(params.get("acc")) || null,
    search: params.get("q"),
  };
}

export async function GET(request: NextRequest) {
  try {
    const uid = (await getViewer()).userId;
    const params = request.nextUrl.searchParams;
    const limit = Math.min(Math.max(Number(params.get("limit") ?? 50) || 50, 1), 200);
    const offset = Math.max(Number(params.get("offset") ?? 0) || 0, 0);
    const filters = filtersFrom(params);
    const [settings, list, total, totals] = await Promise.all([
      getSettings(uid),
      getTransactions(uid, { ...filters, limit, offset }),
      countTransactions(uid, filters),
      sumTransactions(uid, filters),
    ]);
    return Response.json({
      ok: true,
      currency: settings.currency,
      locale: settings.locale,
      pagination: { limit, offset, total },
      totals,
      data: list,
    });
  } catch (error) {
    return Response.json({ ok: false, error: error instanceof Error ? error.message : "unknown" }, { status: 500 });
  }
}

type Payload = {
  type?: string;
  amount?: number | string;
  accountId?: number;
  categoryId?: number | null;
  transferAccountId?: number | null;
  date?: string;
  description?: string;
  merchant?: string | null;
  location?: string | null;
  notes?: string | null;
};

export async function POST(request: NextRequest) {
  try {
    if (request.headers.get("sec-fetch-site") === "cross-site") {
      return Response.json({ ok: false, error: "cross-site request blocked" }, { status: 403 });
    }
    const uid = (await getViewer()).userId;
    const body = (await request.json()) as Payload;
    const amount = typeof body.amount === "string" ? Number(body.amount.replace(",", ".")) : Number(body.amount);
    const type = body.type === "income" || body.type === "transfer" ? body.type : "expense";
    const accountId = Number(body.accountId) || 0;
    const transferAccountId = Number(body.transferAccountId) || null;

    if (!Number.isFinite(amount) || amount <= 0) return Response.json({ ok: false, error: "amount must be > 0" }, { status: 400 });
    if (!accountId) return Response.json({ ok: false, error: "accountId is required" }, { status: 400 });
    if (type === "transfer" && (!transferAccountId || transferAccountId === accountId)) {
      return Response.json({ ok: false, error: "transfers need a different transferAccountId" }, { status: 400 });
    }

    const ids = type === "transfer" && transferAccountId ? [accountId, transferAccountId] : [accountId];
    const owned = await db
      .select({ id: accounts.id })
      .from(accounts)
      .where(and(eq(accounts.userId, uid), inArray(accounts.id, ids)));
    if (owned.length !== new Set(ids).size) return Response.json({ ok: false, error: "unknown account" }, { status: 404 });

    let categoryId: number | null = null;
    if (type !== "transfer" && body.categoryId) {
      const found = await db
        .select({ id: categories.id })
        .from(categories)
        .where(and(eq(categories.userId, uid), eq(categories.id, Number(body.categoryId))))
        .limit(1);
      categoryId = found[0]?.id ?? null;
    }

    const place = type === "transfer" ? null : resolvePlace(body.location);
    const [inserted] = await db
      .insert(transactions)
      .values({
        userId: uid,
        accountId,
        categoryId,
        type,
        amount: (Math.round(amount * 100) / 100).toFixed(2),
        description: (body.description ?? "Movimiento API").slice(0, 160),
        merchant: body.merchant?.slice(0, 120) ?? null,
        location: place?.name ?? null,
        latitude: place?.lat !== null && place?.lat !== undefined ? place.lat.toFixed(6) : null,
        longitude: place?.lon !== null && place?.lon !== undefined ? place.lon.toFixed(6) : null,
        notes: body.notes?.slice(0, 500) ?? null,
        date: isISODate(body.date) ? body.date : todayISO(),
        transferAccountId: type === "transfer" ? transferAccountId : null,
      })
      .returning({ id: transactions.id });

    return Response.json({ ok: true, id: inserted?.id, url: `/transacciones/${inserted?.id}` }, { status: 201 });
  } catch (error) {
    return Response.json({ ok: false, error: error instanceof Error ? error.message : "unknown" }, { status: 500 });
  }
}
