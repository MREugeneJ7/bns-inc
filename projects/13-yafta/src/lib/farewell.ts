import { formatMoney, formatNumber, formatPercent } from "./format";

export type FarewellLine = {
  emoji: string;
  text: string;
  proof: string;
};

/** Minimal subset of GET /api/profile used by the logout spinner. */
export type ProfileSnapshot = {
  ok?: boolean;
  currency?: string;
  locale?: string;
  sassScore?: number;
  viewer?: { username?: string; demo?: boolean };
  archetype?: { title?: string; emoji?: string };
  sample?: { totalTx?: number; expenseCount?: number };
  balances?: {
    netWorth?: number;
    creditDebt?: number;
    activeAccounts?: number;
    netWorthPerAccount?: number;
  };
  monthly?: {
    income?: number;
    expense?: number;
    net?: number;
    savingsRate?: number;
  };
  tickets?: {
    outliers?: Array<{
      description: string;
      amount: number;
      percentile: number;
    }>;
  };
  geo?: {
    homeName?: string | null;
    radiusKm?: number;
    trips?: Array<{
      location: string;
      amount: number;
      distanceKm: number | null;
      description: string;
    }>;
    tripClusters?: Array<{
      place: string;
      dayCount: number;
      total: number;
      distanceKm: number | null;
    }>;
    secondHomes?: Array<{
      place: string;
      count: number;
      months: number;
      distanceKm: number;
      total: number;
    }>;
  };
  concentration?: {
    topMerchant?: {
      name: string;
      total: number;
      count: number;
    } | null;
  };
  habits?: {
    microCount?: number;
    microTotal?: number;
    microThreshold?: number;
  };
};

export const LOGOUT_SLEEP_MS = 5_000;

export const OPENING_FAREWELL: FarewellLine = {
  emoji: "💅",
  text: "Sí, yo también querría dejar de ver esto",
  proof: "sleep(5000) · CPU: 0% · rencor: 100%",
};

export const FALLBACK_PARODY_LINES: FarewellLine[] = [
  {
    emoji: "🔐",
    text: "Re-encrypting the cryptography itself…",
    proof: "mentira · es literalmente un setTimeout de 5.000 ms",
  },
  {
    emoji: "⏳",
    text: "Doing absolutely nothing important…",
    proof: "simetría de UX · 0 B de RAM reservados solo para ti",
  },
  {
    emoji: "🗄️",
    text: "Borrando tus malas decisiones… es broma, todo sigue en PostgreSQL",
    proof: "persistencia ACID · cero amnesia financiera",
  },
  {
    emoji: "👏",
    text: "Guardando tu expediente con las pestañas postizas bien puestas…",
    proof: "La Contable nunca olvida",
  },
];

export const INITIAL_FAREWELL_LINES: FarewellLine[] = [
  OPENING_FAREWELL,
  ...FALLBACK_PARODY_LINES,
];

export const DONE_FAREWELL: FarewellLine = {
  emoji: "🚪",
  text: "Listo. Ya puedes fingir que tu banco no existe.",
  proof: "token OAuth2 revocado al terminar el castigo",
};

/**
 * Produces the 4-step farewell queue shown across the 5-second logout sleep.
 * Slot 0 is always the instant opening line so swapping in the fetched profile
 * never causes a jarring jump mid-sentence.
 */
export function buildFarewellMessages(
  profile: ProfileSnapshot | null | undefined,
  randomPick = Math.random,
): FarewellLine[] {
  if (!profile || profile.ok === false) return INITIAL_FAREWELL_LINES;

  const currency = profile.currency || "EUR";
  const locale = profile.locale || "es-ES";
  const fm = (v: number, opts?: Parameters<typeof formatMoney>[3]) =>
    formatMoney(v, currency, locale, opts);
  const fp = (v: number) => formatPercent(v, locale);
  const fkm = (km: number) => `${formatNumber(Math.round(km), locale)} km`;

  const lines: FarewellLine[] = [OPENING_FAREWELL];

  // 1. Travel guilt-trip (priority #1: guaranteed to appear at ~1.25 s if any away trip exists)
  const home = profile.geo?.homeName;
  const distByPlace = new Map<string, number>();
  for (const trip of profile.geo?.trips ?? []) {
    if (trip.distanceKm !== null && trip.distanceKm !== undefined) {
      distByPlace.set(trip.location.trim().toLowerCase(), trip.distanceKm);
    }
  }

  type PlaceCandidate = {
    place: string;
    total: number;
    distanceKm: number | null;
    note?: string;
  };
  const placeCandidates: PlaceCandidate[] = [];
  const seenPlaces = new Set<string>();

  for (const cluster of profile.geo?.tripClusters ?? []) {
    const key = cluster.place.trim().toLowerCase();
    if (!key || seenPlaces.has(key)) continue;
    seenPlaces.add(key);
    placeCandidates.push({
      place: cluster.place.trim(),
      total: cluster.total,
      distanceKm: cluster.distanceKm ?? distByPlace.get(key) ?? null,
    });
  }
  for (const trip of profile.geo?.trips ?? []) {
    const key = trip.location.trim().toLowerCase();
    if (!key || seenPlaces.has(key)) continue;
    seenPlaces.add(key);
    placeCandidates.push({
      place: trip.location.trim(),
      total: trip.amount,
      distanceKm: trip.distanceKm,
    });
  }
  for (const sh of profile.geo?.secondHomes ?? []) {
    const key = sh.place.trim().toLowerCase();
    if (!key || seenPlaces.has(key)) continue;
    seenPlaces.add(key);
    placeCandidates.push({
      place: sh.place.trim(),
      total: sh.total,
      distanceKm: sh.distanceKm,
      note: `${sh.count} visitas`,
    });
  }

  if (placeCandidates.length > 0) {
    const chosen = placeCandidates[Math.floor(randomPick() * placeCandidates.length) % placeCandidates.length];
    const distPart =
      chosen.distanceKm !== null
        ? `${fkm(chosen.distanceKm)}${home ? ` de ${home}` : ""}`
        : home
          ? `fuera de ${home}`
          : "fuera de tu zona común";
    lines.push({
      emoji: "✈️",
      text: `Por mucho que huyas no dejará de perseguirte la mala decisión de aquel viaje a ${chosen.place}`,
      proof: `📍 ${distPart} · ${fm(chosen.total)}${chosen.note ? ` · ${chosen.note}` : ""}`,
    });
  }

  // 2. Hard-data personal stingers for the middle slot(s)
  const personal: FarewellLine[] = [];

  const debt = profile.balances?.creditDebt ?? 0;
  if (debt > 0) {
    personal.push({
      emoji: "💳",
      text: `Puedes cerrar la pestaña, pero esos −${fm(debt)} de deuda se quedan aquí esperándote`,
      proof: "el interés compuesto no cierra sesión",
    });
  }

  const topOutlier = profile.tickets?.outliers?.[0];
  if (topOutlier && topOutlier.amount > 0) {
    personal.push({
      emoji: "🎩",
      text: `Cerrar sesión no deshace esos ${fm(topOutlier.amount)} en «${topOutlier.description}»`,
      proof: `percentil P${Math.round(topOutlier.percentile)} · sigue en PostgreSQL`,
    });
  }

  const topMerchant = profile.concentration?.topMerchant;
  if (topMerchant && topMerchant.count >= 2) {
    personal.push({
      emoji: "💍",
      text: `${topMerchant.name} ya te está echando de menos (${topMerchant.count} visitas)`,
      proof: `${fm(topMerchant.total)} acumulados`,
    });
  }

  const activeAccounts = profile.balances?.activeAccounts ?? 0;
  const netWorth = profile.balances?.netWorth ?? 0;
  const perAccount = profile.balances?.netWorthPerAccount ?? 0;
  if (activeAccounts >= 3 && perAccount < 10_000) {
    personal.push({
      emoji: "🏦",
      text: `Cerrando con candado tus ${activeAccounts} cuentas para repartir ${fm(netWorth)}`,
      proof: `${fm(perAccount)} / cuenta · holding de Hacendado`,
    });
  }

  const microCount = profile.habits?.microCount ?? 0;
  const microTotal = profile.habits?.microTotal ?? 0;
  const microThreshold = profile.habits?.microThreshold ?? 20;
  if (microCount >= 3 && microTotal > 0) {
    personal.push({
      emoji: "🐜",
      text: `Tus ${microCount} gastos hormiga (≤${microThreshold} €) siguen aquí riéndose de ti`,
      proof: `${fm(microTotal)} en «solo era un caprichito»`,
    });
  }

  const income = profile.monthly?.income ?? 0;
  const savingsRate = profile.monthly?.savingsRate ?? 0;
  const net = profile.monthly?.net ?? 0;
  if (income > 0 && savingsRate >= 0.3) {
    personal.push({
      emoji: "🧐",
      text: `Huyendo con tu ${fp(savingsRate)} de ahorro… ¿a quién quieres impresionar?`,
      proof: `neto ${fm(net, { sign: true })}`,
    });
  }

  if ((profile.sample?.totalTx ?? 0) === 0) {
    personal.push({
      emoji: "🦗",
      text: "Cerrando sesión con 0 movimientos. Qué misterio tan apasionante",
      proof: "n = 0 · sospechoso igual",
    });
  } else if (profile.archetype?.title && (profile.sassScore ?? 0) >= 60) {
    personal.push({
      emoji: profile.archetype.emoji || "⚖️",
      text: `Archivando tu expediente de «${profile.archetype.title}»`,
      proof: `índice de juicio ${profile.sassScore}/100`,
    });
  }

  if (personal.length > 0) {
    // Pick up to 1 (if we already have a travel bomb) or 2 personal stingers
    const slots = placeCandidates.length > 0 ? 1 : 2;
    const startIdx = Math.floor(randomPick() * personal.length) % personal.length;
    for (let i = 0; i < Math.min(slots, personal.length); i += 1) {
      lines.push(personal[(startIdx + i) % personal.length]);
    }
  }

  // 3. Symmetric parody lines to finish the 5-second wait
  const parodyStart = Math.floor(randomPick() * FALLBACK_PARODY_LINES.length) % FALLBACK_PARODY_LINES.length;
  for (let i = 0; i < FALLBACK_PARODY_LINES.length; i += 1) {
    lines.push(FALLBACK_PARODY_LINES[(parodyStart + i) % FALLBACK_PARODY_LINES.length]);
  }

  return lines;
}
