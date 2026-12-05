import type { NextRequest } from "next/server";
import { previewGeocode } from "@/lib/geocode";
import { isOnlinePlace, normalizePlaceKey, resolvePlace } from "@/lib/geo";
import { getViewer } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 20;

/**
 * GET /api/geocode?q=la+orotava&home=madrid
 * Live place resolution for the transaction form. Uses the offline gazetteer
 * first, then the DB cache, then Nominatim → Photon → Open-Meteo.
 */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim().slice(0, 120) ?? "";
  if (!q) {
    return Response.json({ ok: false, error: "Falta el parámetro q." }, { status: 400 });
  }
  try {
    // Touch the session so the endpoint is authenticated like the rest of the app.
    await getViewer();

    if (isOnlinePlace(q)) {
      return Response.json({ ok: true, name: "Online", lat: null, lon: null, country: "NET", source: "gazetteer", virtual: true });
    }

    const offline = resolvePlace(q);
    if (offline && offline.lat !== null && offline.lon !== null) {
      return Response.json({
        ok: true,
        name: offline.name,
        displayName: offline.name,
        lat: offline.lat,
        lon: offline.lon,
        country: offline.country,
        source: "gazetteer",
        key: normalizePlaceKey(q),
      });
    }

    const result = await previewGeocode(q);
    return Response.json({ ok: true, ...result, key: normalizePlaceKey(q) });
  } catch (error) {
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : "unknown" },
      { status: 500 },
    );
  }
}
