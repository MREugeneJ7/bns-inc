/**
 * Pure geography: offline gazetteer, spherical math and the statistical
 * definition of "your common zone". No DB, no network → safe on the client.
 */

export type KnownPlace = {
  name: string;
  country: string;
  lat: number;
  lon: number;
  aliases?: string[];
};

export const KNOWN_PLACES: KnownPlace[] = [
  // Spain
  { name: "Madrid", country: "ES", lat: 40.4168, lon: -3.7038 },
  { name: "Barcelona", country: "ES", lat: 41.3874, lon: 2.1686, aliases: ["bcn"] },
  { name: "Valencia", country: "ES", lat: 39.4699, lon: -0.3763 },
  { name: "Sevilla", country: "ES", lat: 37.3891, lon: -5.9845, aliases: ["seville"] },
  { name: "Zaragoza", country: "ES", lat: 41.6488, lon: -0.8891 },
  { name: "Málaga", country: "ES", lat: 36.7213, lon: -4.4214 },
  { name: "Bilbao", country: "ES", lat: 43.263, lon: -2.935 },
  { name: "San Sebastián", country: "ES", lat: 43.3183, lon: -1.9812, aliases: ["donostia", "donosti"] },
  { name: "Granada", country: "ES", lat: 37.1773, lon: -3.5986 },
  { name: "Alicante", country: "ES", lat: 38.3452, lon: -0.481 },
  { name: "Murcia", country: "ES", lat: 37.9922, lon: -1.1307 },
  { name: "Córdoba", country: "ES", lat: 37.8882, lon: -4.7794 },
  { name: "Valladolid", country: "ES", lat: 41.6523, lon: -4.7245 },
  { name: "Salamanca", country: "ES", lat: 40.9701, lon: -5.6635 },
  { name: "Toledo", country: "ES", lat: 39.8628, lon: -4.0273 },
  { name: "A Coruña", country: "ES", lat: 43.3623, lon: -8.4115, aliases: ["coruna", "la coruna"] },
  { name: "Vigo", country: "ES", lat: 42.2406, lon: -8.7207 },
  { name: "Santiago de Compostela", country: "ES", lat: 42.8782, lon: -8.5448 },
  { name: "Oviedo", country: "ES", lat: 43.3619, lon: -5.8494 },
  { name: "Gijón", country: "ES", lat: 43.5322, lon: -5.6611 },
  { name: "Santander", country: "ES", lat: 43.4623, lon: -3.8099 },
  { name: "Pamplona", country: "ES", lat: 42.8125, lon: -1.6458 },
  { name: "Cádiz", country: "ES", lat: 36.5271, lon: -6.2886 },
  { name: "Marbella", country: "ES", lat: 36.5101, lon: -4.8824 },
  { name: "Ibiza", country: "ES", lat: 38.9067, lon: 1.4206, aliases: ["eivissa"] },
  { name: "Palma de Mallorca", country: "ES", lat: 39.5696, lon: 2.6502, aliases: ["mallorca", "palma"] },
  { name: "Menorca", country: "ES", lat: 39.9496, lon: 4.1104 },
  { name: "Tenerife", country: "ES", lat: 28.2916, lon: -16.6291 },
  { name: "Las Palmas", country: "ES", lat: 28.1235, lon: -15.4363, aliases: ["gran canaria"] },
  { name: "Lanzarote", country: "ES", lat: 29.0469, lon: -13.59 },
  // Europe
  { name: "Andorra", country: "AD", lat: 42.5063, lon: 1.5218, aliases: ["andorra la vella"] },
  { name: "Lisboa", country: "PT", lat: 38.7223, lon: -9.1393, aliases: ["lisbon"] },
  { name: "Oporto", country: "PT", lat: 41.1579, lon: -8.6291, aliases: ["porto"] },
  { name: "París", country: "FR", lat: 48.8566, lon: 2.3522 },
  { name: "Londres", country: "GB", lat: 51.5072, lon: -0.1276, aliases: ["london"] },
  { name: "Roma", country: "IT", lat: 41.9028, lon: 12.4964, aliases: ["rome"] },
  { name: "Milán", country: "IT", lat: 45.4642, lon: 9.19, aliases: ["milan"] },
  { name: "Venecia", country: "IT", lat: 45.4408, lon: 12.3155, aliases: ["venice"] },
  { name: "Berlín", country: "DE", lat: 52.52, lon: 13.405 },
  { name: "Múnich", country: "DE", lat: 48.1351, lon: 11.582, aliases: ["munich"] },
  { name: "Ámsterdam", country: "NL", lat: 52.3676, lon: 4.9041 },
  { name: "Bruselas", country: "BE", lat: 50.8503, lon: 4.3517, aliases: ["brussels"] },
  { name: "Zúrich", country: "CH", lat: 47.3769, lon: 8.5417, aliases: ["zurich", "suiza"] },
  { name: "Ginebra", country: "CH", lat: 46.2044, lon: 6.1432, aliases: ["geneva"] },
  { name: "Mónaco", country: "MC", lat: 43.7384, lon: 7.4246 },
  { name: "Viena", country: "AT", lat: 48.2082, lon: 16.3738, aliases: ["vienna"] },
  { name: "Praga", country: "CZ", lat: 50.0755, lon: 14.4378, aliases: ["prague"] },
  { name: "Dublín", country: "IE", lat: 53.3498, lon: -6.2603, aliases: ["dublin"] },
  { name: "Copenhague", country: "DK", lat: 55.6761, lon: 12.5683, aliases: ["copenhagen"] },
  { name: "Estocolmo", country: "SE", lat: 59.3293, lon: 18.0686, aliases: ["stockholm"] },
  { name: "Oslo", country: "NO", lat: 59.9139, lon: 10.7522 },
  { name: "Reikiavik", country: "IS", lat: 64.1466, lon: -21.9426, aliases: ["reykjavik", "islandia"] },
  { name: "Atenas", country: "GR", lat: 37.9838, lon: 23.7275, aliases: ["athens"] },
  { name: "Mykonos", country: "GR", lat: 37.4467, lon: 25.3289, aliases: ["miconos"] },
  { name: "Santorini", country: "GR", lat: 36.3932, lon: 25.4615 },
  { name: "Estambul", country: "TR", lat: 41.0082, lon: 28.9784, aliases: ["istanbul"] },
  // Americas
  { name: "Ciudad de México", country: "MX", lat: 19.4326, lon: -99.1332, aliases: ["cdmx", "mexico df", "df"] },
  { name: "Cancún", country: "MX", lat: 21.1619, lon: -86.8515 },
  { name: "Guadalajara", country: "MX", lat: 20.6597, lon: -103.3496 },
  { name: "Monterrey", country: "MX", lat: 25.6866, lon: -100.3161 },
  { name: "Buenos Aires", country: "AR", lat: -34.6037, lon: -58.3816, aliases: ["caba", "bsas"] },
  { name: "Bogotá", country: "CO", lat: 4.711, lon: -74.0721 },
  { name: "Medellín", country: "CO", lat: 6.2442, lon: -75.5812 },
  { name: "Santiago de Chile", country: "CL", lat: -33.4489, lon: -70.6693, aliases: ["santiago"] },
  { name: "Lima", country: "PE", lat: -12.0464, lon: -77.0428 },
  { name: "Montevideo", country: "UY", lat: -34.9011, lon: -56.1645 },
  { name: "São Paulo", country: "BR", lat: -23.5505, lon: -46.6333, aliases: ["sao paulo"] },
  { name: "Río de Janeiro", country: "BR", lat: -22.9068, lon: -43.1729, aliases: ["rio de janeiro", "rio"] },
  { name: "Nueva York", country: "US", lat: 40.7128, lon: -74.006, aliases: ["new york", "nyc"] },
  { name: "Miami", country: "US", lat: 25.7617, lon: -80.1918 },
  { name: "Los Ángeles", country: "US", lat: 34.0522, lon: -118.2437, aliases: ["los angeles"] },
  { name: "San Francisco", country: "US", lat: 37.7749, lon: -122.4194, aliases: ["sf"] },
  { name: "Las Vegas", country: "US", lat: 36.1699, lon: -115.1398 },
  { name: "Toronto", country: "CA", lat: 43.6532, lon: -79.3832 },
  // Rest of world
  { name: "Tokio", country: "JP", lat: 35.6762, lon: 139.6503, aliases: ["tokyo", "japon"] },
  { name: "Kioto", country: "JP", lat: 35.0116, lon: 135.7681, aliases: ["kyoto"] },
  { name: "Seúl", country: "KR", lat: 37.5665, lon: 126.978, aliases: ["seoul"] },
  { name: "Dubái", country: "AE", lat: 25.2048, lon: 55.2708 },
  { name: "Bali", country: "ID", lat: -8.4095, lon: 115.1889 },
  { name: "Bangkok", country: "TH", lat: 13.7563, lon: 100.5018 },
  { name: "Singapur", country: "SG", lat: 1.3521, lon: 103.8198, aliases: ["singapore"] },
  { name: "Sídney", country: "AU", lat: -33.8688, lon: 151.2093, aliases: ["sydney"] },
  { name: "Maldivas", country: "MV", lat: 3.2028, lon: 73.2207, aliases: ["maldives"] },
  { name: "Marrakech", country: "MA", lat: 31.6295, lon: -7.9811 },
  { name: "El Cairo", country: "EG", lat: 30.0444, lon: 31.2357, aliases: ["cairo"] },
  { name: "Ciudad del Cabo", country: "ZA", lat: -33.9249, lon: 18.4241, aliases: ["cape town"] },
  /** Non-physical marker: never counted as "away from home". */
  { name: "Online", country: "NET", lat: 0, lon: 0, aliases: ["internet", "remoto", "web"] },
];

export const PLACE_SUGGESTIONS = KNOWN_PLACES.map((p) => p.name);

export function normalizePlaceKey(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

const INDEX = new Map<string, KnownPlace>();
for (const place of KNOWN_PLACES) {
  INDEX.set(normalizePlaceKey(place.name), place);
  for (const alias of place.aliases ?? []) INDEX.set(normalizePlaceKey(alias), place);
}

export function isOnlinePlace(value: string | null | undefined) {
  if (!value) return false;
  const key = normalizePlaceKey(value);
  return key === "online" || key === "internet" || key === "remoto" || key === "web";
}

/** Offline gazetteer lookup (instant, no network). */
export function resolvePlace(input: string | null | undefined): {
  name: string;
  lat: number | null;
  lon: number | null;
  country: string | null;
  source: "gazetteer" | "unknown";
} | null {
  if (!input || !input.trim()) return null;
  const clean = input.trim().slice(0, 80);
  const key = normalizePlaceKey(clean);
  const exact = INDEX.get(key);
  if (exact) {
    if (exact.country === "NET") return { name: "Online", lat: null, lon: null, country: "NET", source: "gazetteer" };
    return { name: exact.name, lat: exact.lat, lon: exact.lon, country: exact.country, source: "gazetteer" };
  }
  const head = key.split(",")[0]?.trim();
  if (head && head !== key) {
    const partial = INDEX.get(head);
    if (partial && partial.country !== "NET") {
      return { name: clean, lat: partial.lat, lon: partial.lon, country: partial.country, source: "gazetteer" };
    }
  }
  return { name: clean, lat: null, lon: null, country: null, source: "unknown" };
}

/** Spanish → English region names so "williston dakota del norte" geocodes. */
const ES_REGION_FIXES: Array<[RegExp, string]> = [
  [/\bdakota del norte\b/gi, "North Dakota"],
  [/\bdakota del sur\b/gi, "South Dakota"],
  [/\bcarolina del norte\b/gi, "North Carolina"],
  [/\bcarolina del sur\b/gi, "South Carolina"],
  [/\bnueva york\b/gi, "New York"],
  [/\bnueva jersey\b/gi, "New Jersey"],
  [/\bnuevo mexico\b/gi, "New Mexico"],
  [/\bnueva hampshire\b/gi, "New Hampshire"],
  [/\bvirginia occidental\b/gi, "West Virginia"],
  [/\bflorida\b/gi, "Florida"],
  [/\btejas\b/gi, "Texas"],
  [/\bcalifornia\b/gi, "California"],
  [/\bgran bretana\b/gi, "United Kingdom"],
  [/\binglaterra\b/gi, "England"],
  [/\bpaises bajos\b/gi, "Netherlands"],
  [/\bsuiza\b/gi, "Switzerland"],
  [/\bjapon\b/gi, "Japan"],
  [/\bchina\b/gi, "China"],
  [/\bchequia\b/gi, "Czechia"],
  [/\begrpto\b/gi, "Egypt"],
  [/\bsudafrica\b/gi, "South Africa"],
  [/\bmarruecos\b/gi, "Morocco"],
  [/\bargentina\b/gi, "Argentina"],
  [/\bcolorado\b/gi, "Colorado"],
];

/** Tries the raw query first, then a Spanish-normalised variant. */
export function geocodeQueryVariants(raw: string): string[] {
  const clean = raw.trim().replace(/\s+/g, " ").slice(0, 120);
  if (!clean) return [];
  const out = [clean];
  let fixed = clean;
  for (const [re, replacement] of ES_REGION_FIXES) fixed = fixed.replace(re, replacement);
  if (fixed !== clean) out.push(fixed);
  const noCommas = clean.replace(/\s*,\s*/g, " ");
  if (noCommas !== clean && noCommas !== fixed) out.push(noCommas);
  return out;
}

/** Exact great-circle distance in km (mean Earth radius 6,371 km). */
export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Coordinate-wise median centroid: one holiday can't drag "home" abroad. */
export function medianCentroid(points: Array<{ lat: number; lon: number }>) {
  if (points.length === 0) return null;
  const lats = points.map((p) => p.lat).sort((a, b) => a - b);
  const lons = points.map((p) => p.lon).sort((a, b) => a - b);
  const mid = (arr: number[]) => {
    const m = Math.floor(arr.length / 2);
    return arr.length % 2 === 1 ? arr[m] : (arr[m - 1] + arr[m]) / 2;
  };
  return { lat: mid(lats), lon: mid(lons) };
}

/* ----------------------- "common zone" definition ----------------------- */

export const ZONE_FLOOR_KM = 50;
export const ZONE_CEILING_KM = 300;
/** Share of located expenses that must fall inside the common zone. */
export const ZONE_COVERAGE = 0.7;

export type ZonePoint = {
  place: string;
  lat: number;
  lon: number;
  amount: number;
  date: string;
  txId: number;
};

export type SecondHome = {
  place: string;
  count: number;
  months: number;
  distanceKm: number;
  total: number;
};

export type TripCluster = {
  place: string;
  distanceKm: number | null;
  days: string[];
  dayCount: number;
  total: number;
  txIds: number[];
  firstDate: string;
  lastDate: string;
  country: string | null;
};

export type ZoneDefinition = {
  homeName: string | null;
  homeLat: number | null;
  homeLon: number | null;
  homeSource: "manual" | "inferred" | "none";
  /** Data-driven radius of the user's common zone, in km. */
  radiusKm: number;
  radiusBasis: "p80" | "floor" | "ceiling" | "default";
  p50Km: number;
  p80Km: number;
  p95Km: number;
  locatedCount: number;
  insideCount: number;
  insideShare: number;
  secondHomes: SecondHome[];
  trips: TripCluster[];
  awaySpend: number;
  awayShare: number;
  /** Human explanation of how "outside your zone" was computed. */
  explanation: string;
};

/**
 * What "outside your common zone" means, computed from the user's own data:
 *
 *   radius = clamp(smallest radius containing 70% of your located expenses, 50 km, 300 km)
 *
 * Coverage (not a raw percentile) keeps one or two holidays from inflating the
 * zone even on small samples; the floor keeps a sedentary user from a 3 km
 * "zone" that flags the next town over. A far place visited ≥3 times across ≥2 months is reclassified as a
 * "second home" and excluded from trips. Away expenses are then grouped into
 * consecutive-day clusters = actual trips.
 */
export function computeZone(params: {
  homeLat: number | null;
  homeLon: number | null;
  homeName: string | null;
  homeSource: "manual" | "inferred" | "none";
  points: ZonePoint[];
  totalExpense: number;
}): ZoneDefinition {
  const { homeLat, homeLon, homeName, homeSource, points, totalExpense } = params;
  const withDist = points
    .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon))
    .map((p) => ({
      ...p,
      distanceKm: homeLat !== null && homeLon !== null ? haversineKm(homeLat, homeLon, p.lat, p.lon) : null,
    }));

  const distances = withDist
    .map((p) => p.distanceKm)
    .filter((d): d is number => d !== null)
    .sort((a, b) => a - b);

  // Radius = the smallest radius that contains ZONE_COVERAGE of the user's
  // located expenses. Far more robust than a raw percentile on small samples:
  // two holidays among twelve expenses can't inflate the zone.
  let radiusKm = ZONE_FLOOR_KM;
  let radiusBasis: ZoneDefinition["radiusBasis"] = "default";
  if (distances.length >= 5) {
    const need = Math.ceil(ZONE_COVERAGE * distances.length);
    const covering = distances[Math.min(need - 1, distances.length - 1)];
    if (covering <= ZONE_FLOOR_KM) {
      radiusKm = ZONE_FLOOR_KM;
      radiusBasis = "floor";
    } else if (covering >= ZONE_CEILING_KM) {
      radiusKm = ZONE_CEILING_KM;
      radiusBasis = "ceiling";
    } else {
      radiusKm = Math.max(ZONE_FLOOR_KM, Math.round(covering));
      radiusBasis = "p80";
    }
  }

  const pct = (p: number) =>
    distances.length === 0 ? 0 : distances[Math.min(distances.length - 1, Math.floor(p * distances.length))];

  const candidates = withDist.filter(
    (p) => p.distanceKm !== null && p.distanceKm > radiusKm && p.place.toLowerCase() !== (homeName ?? "").toLowerCase(),
  );

  // Far places that behave like a second home: repeated across months.
  const byPlace = new Map<string, typeof candidates>();
  for (const p of candidates) {
    const key = normalizePlaceKey(p.place);
    byPlace.set(key, [...(byPlace.get(key) ?? []), p]);
  }
  const secondHomes: SecondHome[] = [];
  const secondHomeKeys = new Set<string>();
  for (const [key, rows] of byPlace) {
    const months = new Set(rows.map((r) => r.date.slice(0, 7))).size;
    if (rows.length >= 3 && months >= 2) {
      secondHomeKeys.add(key);
      secondHomes.push({
        place: rows[0].place,
        count: rows.length,
        months,
        distanceKm: Math.round(rows[0].distanceKm as number),
        total: rows.reduce((acc, r) => acc + r.amount, 0),
      });
    }
  }
  secondHomes.sort((a, b) => b.total - a.total);

  const awayPoints = candidates.filter((p) => !secondHomeKeys.has(normalizePlaceKey(p.place)));
  const trips = clusterTrips(awayPoints);
  const awaySpend = awayPoints.reduce((acc, p) => acc + p.amount, 0);

  const insideCount = withDist.filter((p) => p.distanceKm !== null && p.distanceKm <= radiusKm).length;
  const explanation =
    homeLat === null
      ? "Sin coordenadas de tu ciudad base no puedo medir distancias: fija tu ciudad en Ajustes o añade la ciudad a tus gastos."
      : `Tu zona común es un radio de ${radiusKm} km alrededor de ${homeName} (${
          radiusBasis === "p80"
            ? `el radio más pequeño que contiene el 70% de tus ${distances.length} gastos con coordenadas`
            : radiusBasis === "floor"
              ? `el radio que cubre el 70% de tus gastos era ≤${ZONE_FLOOR_KM} km, aplico el suelo`
              : radiusBasis === "ceiling"
                ? `el radio que cubre el 70% superaba ${ZONE_CEILING_KM} km, aplico el techo`
                : "menos de 5 gastos con coordenadas, uso el valor por defecto"
        }). Dentro: ${insideCount}/${withDist.length} gastos (${withDist.length > 0 ? Math.round((insideCount / withDist.length) * 100) : 0}%). Fuera: ${awayPoints.length} gastos en ${trips.length} viaje${trips.length === 1 ? "" : "s"}${
          secondHomes.length > 0 ? `, más ${secondHomes.length} segunda${secondHomes.length === 1 ? "" : "s"} residencia${secondHomes.length === 1 ? "" : "s"} (${secondHomes.map((s) => s.place).join(", ")}) que no cuento como viaje` : ""
        }.`;

  return {
    homeName,
    homeLat,
    homeLon,
    homeSource,
    radiusKm,
    radiusBasis,
    p50Km: Math.round(pct(0.5)),
    p80Km: Math.round(pct(0.8)),
    p95Km: Math.round(pct(0.95)),
    locatedCount: withDist.length,
    insideCount,
    insideShare: withDist.length > 0 ? insideCount / withDist.length : 0,
    secondHomes,
    trips,
    awaySpend,
    awayShare: totalExpense > 0 ? awaySpend / totalExpense : 0,
    explanation,
  };
}

/** Groups away expenses of the same place into consecutive-day runs (a trip). */
export function clusterTrips(points: ZonePoint[]): TripCluster[] {
  const byPlace = new Map<string, ZonePoint[]>();
  for (const p of points) {
    const key = normalizePlaceKey(p.place);
    byPlace.set(key, [...(byPlace.get(key) ?? []), p]);
  }
  const trips: TripCluster[] = [];
  for (const rows of byPlace.values()) {
    const sorted = [...rows].sort((a, b) => a.date.localeCompare(b.date));
    let run: ZonePoint[] = [];
    const flush = () => {
      if (run.length === 0) return;
      const days = [...new Set(run.map((r) => r.date))].sort();
      trips.push({
        place: run[0].place,
        distanceKm: null,
        days,
        dayCount: days.length,
        total: run.reduce((acc, r) => acc + r.amount, 0),
        txIds: run.map((r) => r.txId),
        firstDate: days[0],
        lastDate: days[days.length - 1],
        country: null,
      });
      run = [];
    };
    for (const row of sorted) {
      if (run.length === 0) {
        run = [row];
        continue;
      }
      const last = run[run.length - 1].date;
      const gap = Math.round(
        (Date.parse(`${row.date}T00:00:00Z`) - Date.parse(`${last}T00:00:00Z`)) / 86400000,
      );
      if (gap <= 2) run.push(row);
      else {
        flush();
        run = [row];
      }
    }
    flush();
  }
  trips.sort((a, b) => b.total - a.total);
  return trips;
}
