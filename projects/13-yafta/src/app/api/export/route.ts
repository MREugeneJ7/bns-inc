import type { NextRequest } from "next/server";
import { getSettings, getTransactions } from "@/lib/queries";
import { isISODate, parseMonthKey } from "@/lib/format";
import { getViewer } from "@/lib/session";

export const dynamic = "force-dynamic";

function csvCell(value: unknown) {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
  try {
    const uid = (await getViewer()).userId;
    const params = request.nextUrl.searchParams;
    const m = params.get("m");
    const filters = {
      month: m && m !== "todo" ? parseMonthKey(m) : null,
      from: isISODate(params.get("desde")) ? params.get("desde") : null,
      to: isISODate(params.get("hasta")) ? params.get("hasta") : null,
      type: params.get("type"),
      categoryId: Number(params.get("cat")) || null,
      accountId: Number(params.get("acc")) || null,
      search: params.get("q"),
    };
    const [settings, rows] = await Promise.all([getSettings(uid), getTransactions(uid, { ...filters, limit: 500 })]);

    const header = ["id", "fecha", "tipo", "importe", "moneda", "concepto", "comercio", "ubicacion", "categoria", "cuenta", "cuenta_destino", "notas"];
    const body = rows.map((row) =>
      [
        row.id,
        row.date,
        row.type,
        row.amount.toFixed(2),
        settings.currency,
        row.description,
        row.merchant,
        row.location,
        row.categoryName,
        row.accountName,
        row.transferAccountName,
        row.notes,
      ]
        .map(csvCell)
        .join(","),
    );
    const label = filters.month ? `yafta-${filters.month}` : "yafta-export";
    return new Response(["\uFEFF" + header.join(","), ...body].join("\n"), {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="${label}.csv"`,
      },
    });
  } catch (error) {
    return Response.json({ ok: false, error: error instanceof Error ? error.message : "unknown" }, { status: 500 });
  }
}
