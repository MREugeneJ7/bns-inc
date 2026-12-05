import { eq, inArray, sql } from "drizzle-orm";
import { db } from "../db";
import { geocodeCache } from "../db/schema";
import { geocodeQueryVariants, normalizePlaceKey, resolvePlace } from "./geo";

export type Geocoded = {
  name: string;
  displayName: string;
  lat: number | null;
  lon: number | null;
  country: string | null;
  /** gazetteer = offline, others = live public API */
  source: "gazetteer" | "nominatim" | "photon" | "open-meteo" | "unknown";
};

const USER_AGENT = "yafta/1.0 (personal finance tracker; contact: dev@yafta.local)";
const REQUEST_TIMEOUT_MS = 2500;
/** Total wall-clock budget for one lookup, so a save never hangs. */
const TOTAL_BUDGET_MS = 6000;

/** Nominatim's usage policy asks for ≤1 request/second. */
let nominatimReadyAt = 0;
async function nominatimThrottle() {
  const wait = nominatimReadyAt - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  nominatimReadyAt = Date.now() + 1100;
}

async function withTimeout<T>(promise: Promise<T>, ms = REQUEST_TIMEOUT_MS): Promise<T> {
  return await Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
  ]);
}

type CacheRow = typeof geocodeCache.$inferSelect;

async function readCache(key: string): Promise<CacheRow | null> {
  const found = await db
    .select()
    .from(geocodeCache)
    .where(eq(geocodeCache.queryKey, key))
    .limit(1)
    .catch(() => []);
  return found[0] ?? null;
}

async function writeCache(row: {
  queryKey: string;
  displayName: string;
  country: string | null;
  countryCode: string | null;
  lat: number;
  lon: number;
  source: string;
}) {
  await db
    .insert(geocodeCache)
    .values({
      queryKey: row.queryKey,
      displayName: row.displayName.slice(0, 240),
      country: row.country,
      countryCode: row.countryCode,
      latitude: row.lat.toFixed(6),
      longitude: row.lon.toFixed(6),
      source: row.source,
    })
    .onConflictDoUpdate({
      target: geocodeCache.queryKey,
      set: { hits: sql`${geocodeCache.hits} + 1`, displayName: row.displayName.slice(0, 240) },
    })
    .catch(() => undefined);
}

async function fetchJson(url: string, headers: Record<string, string> = {}) {
  const response = await withTimeout(fetch(url, { headers: { "user-agent": USER_AGENT, accept: "application/json", ...headers } }));
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()) as unknown;
}

async function fromNominatim(query: string) {
  await nominatimThrottle();
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=jsonv2&limit=1&addressdetails=1`;
  const data = (await fetchJson(url)) as Array<{
    lat: string;
    lon: string;
    display_name: string;
    addresstype?: string;
    address?: Record<string, string>;
  }>;
  const hit = data[0];
  if (!hit) return null;
  return {
    displayName: hit.display_name,
    country: hit.address?.country ?? null,
    countryCode: (hit.address?.country_code ?? "").toUpperCase() || null,
    lat: Number(hit.lat),
    lon: Number(hit.lon),
    source: "nominatim" as const,
  };
}

async function fromPhoton(query: string) {
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=1&lang=default`;
  const data = (await fetchJson(url)) as {
    features?: Array<{
      geometry?: { coordinates?: number[] };
      properties?: {
        name?: string;
        city?: string;
        state?: string;
        country?: string;
        countrycode?: string;
        county?: string;
        type?: string;
      };
    }>;
  };
  const feature = data.features?.[0];
  const coords = feature?.geometry?.coordinates;
  const props = feature?.properties;
  if (!feature || !coords || coords.length < 2 || !props) return null;
  const label = [props.name, props.county, props.state, props.country].filter(Boolean).join(", ");
  return {
    displayName: label || query,
    country: props.country ?? null,
    countryCode: (props.countrycode ?? "").toUpperCase() || null,
    lat: coords[1],
    lon: coords[0],
    source: "photon" as const,
  };
}

async function fromOpenMeteo(query: string) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=es&format=json`;
  const data = (await fetchJson(url)) as {
    results?: Array<{
      name: string;
      latitude: number;
      longitude: number;
      country?: string;
      country_code?: string;
      admin1?: string;
      admin2?: string;
      feature_code?: string;
    }>;
  };
  const hit = data.results?.[0];
  if (!hit) return null;
  return {
    displayName: [hit.name, hit.admin2, hit.admin1, hit.country].filter(Boolean).join(", "),
    country: hit.country ?? null,
    countryCode: (hit.country_code ?? "").toUpperCase() || null,
    lat: hit.latitude,
    lon: hit.longitude,
    source: "open-meteo" as const,
  };
}

type ProviderHit = {
  displayName: string;
  country: string | null;
  countryCode: string | null;
  lat: number;
  lon: number;
  source: "nominatim" | "photon" | "open-meteo";
};

const PROVIDERS: Array<(q: string) => Promise<ProviderHit | null>> = [
  fromNominatim,
  fromPhoton,
  fromOpenMeteo,
];

/**
 * Resolves any free-text place ("la orotava", "williston dakota del norte")
 * into coordinates. Order: DB cache → offline gazetteer → Nominatim → Photon →
 * Open-Meteo. Degrades to "no coordinates" instead of failing the transaction.
 */
export async function geocodePlace(
  input: string | null | undefined,
  opts: { allowNetwork?: boolean } = {},
): Promise<Geocoded> {
  const clean = (input ?? "").trim().slice(0, 120);
  if (!clean) return { name: "", displayName: "", lat: null, lon: null, country: null, source: "unknown" };

  // 1. Offline gazetteer is instant and free.
  const offline = resolvePlace(clean);
  if (offline && offline.lat !== null && offline.lon !== null) {
    return {
      name: offline.name,
      displayName: offline.name,
      lat: offline.lat,
      lon: offline.lon,
      country: offline.country,
      source: "gazetteer",
    };
  }
  if (offline && offline.country === "NET") {
    return { name: "Online", displayName: "Online", lat: null, lon: null, country: "NET", source: "gazetteer" };
  }

  const variants = geocodeQueryVariants(clean);

  // 2. DB cache (exact key, then every variant).
  for (const variant of variants) {
    const key = normalizePlaceKey(variant);
    const cached = await readCache(key);
    if (cached) {
      void db.update(geocodeCache).set({ hits: sql`${geocodeCache.hits} + 1` }).where(eq(geocodeCache.id, cached.id)).catch(() => undefined);
      return {
        name: clean,
        displayName: cached.displayName,
        lat: Number(cached.latitude),
        lon: Number(cached.longitude),
        country: cached.country,
        source: cached.source as Geocoded["source"],
      };
    }
  }

  if (opts.allowNetwork === false) {
    return { name: clean, displayName: clean, lat: null, lon: null, country: null, source: "unknown" };
  }

  // 3. Live public APIs, inside a hard time budget.
  const deadline = Date.now() + TOTAL_BUDGET_MS;
  for (const variant of variants) {
    for (const provider of PROVIDERS) {
      if (Date.now() > deadline) break;
      try {
        const hit = await provider(variant);
        if (hit && Number.isFinite(hit.lat) && Number.isFinite(hit.lon)) {
          const key = normalizePlaceKey(variant);
          await writeCache({ queryKey: key, ...hit });
          return {
            name: clean,
            displayName: hit.displayName,
            lat: hit.lat,
            lon: hit.lon,
            country: hit.country,
            source: hit.source,
          };
        }
      } catch {
        /* provider down / rate-limited / no sandbox internet → try the next one */
      }
    }
  }

  // 4. Nothing found: keep the label, no coordinates (still searchable/exported).
  return { name: clean, displayName: clean, lat: null, lon: null, country: null, source: "unknown" };
}

/**
 * Cache-only lookup (never hits the network): used while rendering profiles so
 * a page view can't trigger geocoding calls. One batched query for all names.
 */
export async function cachedCoordsMany(names: string[]): Promise<Map<string, { lat: number; lon: number; displayName: string; country: string | null }>> {
  const out = new Map<string, { lat: number; lon: number; displayName: string; country: string | null }>();
  const keys = [...new Set(names.map((n) => normalizePlaceKey(n)).filter(Boolean))];
  if (keys.length === 0) return out;
  const rows = await db
    .select()
    .from(geocodeCache)
    .where(inArray(geocodeCache.queryKey, keys))
    .catch(() => []);
  for (const row of rows as CacheRow[]) {
    out.set(row.queryKey, {
      lat: Number(row.latitude),
      lon: Number(row.longitude),
      displayName: row.displayName,
      country: row.country,
    });
  }
  return out;
}

/** Convenience for the API/UI preview endpoint. */
export async function previewGeocode(query: string) {
  const offline = resolvePlace(query);
  if (offline && offline.lat !== null) {
    return { name: offline.name, lat: offline.lat, lon: offline.lon, country: offline.country, source: "offline gazetteer" as const, cached: true };
  }
  const result = await geocodePlace(query);
  return { ...result, cached: result.source !== "unknown" };
}
