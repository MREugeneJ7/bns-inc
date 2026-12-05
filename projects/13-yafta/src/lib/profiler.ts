import {
  currentMonthKey,
  daysElapsedInMonth,
  daysInMonthKey,
  formatMoney,
  formatNumber,
  formatPercent,
  monthLabel,
  monthsUntil,
  shiftMonth,
} from "./format";
import {
  computeZone,
  haversineKm,
  isOnlinePlace,
  medianCentroid,
  normalizePlaceKey,
  resolvePlace,
  type SecondHome,
  type TripCluster,
  type ZonePoint,
} from "./geo";
import { cachedCoordsMany } from "./geocode";
import {
  getAccounts,
  getAllTransactionsForProfile,
  getBudgets,
  getCategories,
  getGoalList,
  getSettings,
  type AccountWithBalance,
  type BudgetWithSpending,
  type CategoryRow,
  type GoalView,
  type TransactionRow,
} from "./queries";
import {
  benfordTest,
  coefficientOfVariation,
  fmtZ,
  gini,
  herfindahlIndex,
  iqrFences,
  linearSlope,
  mad,
  mean,
  median,
  modifiedZScore,
  percentileRank,
  quantile,
  sampleStdDev,
  shannonEntropyNormalized,
  sortAsc,
  sum,
  zScore,
  type BenfordResult,
} from "./stats";

export type Severity = "nuclear" | "spicy" | "petty" | "suspicious";

export type VerdictDomain =
  | "affordability"
  | "spending"
  | "geo"
  | "accounts"
  | "category"
  | "budget"
  | "goal"
  | "behavior"
  | "merchant"
  | "transaction"
  | "income"
  | "benford";

export type Verdict = {
  id: string;
  domain: VerdictDomain;
  severity: Severity;
  emoji: string;
  headline: string;
  roast: string;
  evidence: string[];
  formula: string;
  href?: string;
  cta?: string;
};

export type TxTag = {
  label: string;
  tone: "nuclear" | "spicy" | "petty" | "suspicious";
  title: string;
};

export type GeoTrip = {
  txId: number;
  date: string;
  location: string;
  description: string;
  merchant: string | null;
  amount: number;
  distanceKm: number | null;
  inSelectedMonth: boolean;
  categoryIcon: string | null;
};

export type CategoryBaseline = {
  id: number;
  name: string;
  icon: string;
  color: string;
  kind: string;
  currentMonth: number;
  currentCount: number;
  histMean: number;
  histStd: number;
  histMonths: number;
  ticketMedian: number;
  ticketMad: number;
  ticketQ3: number;
  ticketCount: number;
  z: number | null;
  deltaPct: number | null;
  share: number;
  totalAllTime: number;
  quip: string;
  severity: Severity;
};

export type WeekdayPoint = {
  /** 0 = Mon … 6 = Sun */
  index: number;
  label: string;
  short: string;
  total: number;
  count: number;
  avgPerActiveDay: number;
  avgPerCalendarDay: number;
  isWeekend: boolean;
};

export type OutlierDot = {
  id: number;
  date: string;
  description: string;
  merchant: string | null;
  amount: number;
  z: number | null;
  modZ: number | null;
  percentile: number;
  categoryIcon: string | null;
  categoryColor: string | null;
  inSelectedMonth: boolean;
};

export type FinancialProfile = {
  month: string;
  currency: string;
  locale: string;
  sassScore: number;
  archetype: {
    title: string;
    subtitle: string;
    emoji: string;
    badge: string;
  };
  sample: {
    totalTx: number;
    expenseCount: number;
    incomeCount: number;
    transferCount: number;
    historicalMonths: number;
    elapsedDays: number;
    daysInMonth: number;
    isPartialMonth: boolean;
  };
  balances: {
    netWorth: number;
    liquidBalance: number;
    creditDebt: number;
    investmentBalance: number;
    cashBalance: number;
    checkingBalance: number;
    activeAccounts: number;
    archivedAccounts: number;
    netWorthPerAccount: number;
    microAccounts: number;
    dormantAccounts: number;
    idleCheckingCostYear: number;
  };
  monthly: {
    income: number;
    expense: number;
    net: number;
    savingsRate: number;
    histExpenseMean: number;
    histExpenseStd: number;
    histExpenseMedian: number;
    histExpenseCv: number;
    histIncomeMean: number;
    histNetMean: number;
    expenseZ: number | null;
    expenseDeltaPct: number | null;
    projectedExpense: number;
    projectedZ: number | null;
    projectedDeltaPct: number | null;
    /** Same day-of-month comparison across prior months (fairer for day 1-20!). */
    mtdPriorMean: number;
    mtdPriorStd: number;
    mtdPriorCount: number;
    mtdZ: number | null;
    mtdDeltaPct: number | null;
    driftPerMonth: number;
    burnRatio: number;
    runwayMonths: number | null;
    /** Monthly totals used as historical baseline. */
    priorMonths: Array<{ month: string; expense: number; income: number; net: number }>;
  };
  tickets: {
    n: number;
    sorted: number[];
    mean: number;
    std: number;
    median: number;
    mad: number;
    q1: number;
    q3: number;
    iqr: number;
    p90: number;
    p95: number;
    upperFence: number;
    extremeFence: number;
    max: number;
    min: number;
    gini: number;
    outliers: OutlierDot[];
    monthOutliers: OutlierDot[];
  };
  geo: {
    homeName: string | null;
    homeSource: "manual" | "inferred" | "none";
    homeLat: number | null;
    homeLon: number | null;
    homeShare: number;
    locatedExpenseCount: number;
    /** Data-driven radius of the common zone (P80 of own distances, clamped). */
    radiusKm: number;
    radiusBasis: "p80" | "floor" | "ceiling" | "default";
    /** @deprecated kept for backwards compatibility, equals radiusKm */
    radiusP80Km: number;
    p50Km: number;
    p80Km: number;
    p95Km: number;
    insideCount: number;
    insideShare: number;
    explanation: string;
    secondHomes: SecondHome[];
    tripClusters: TripCluster[];
    trips: GeoTrip[];
    monthTrips: GeoTrip[];
    totalAwaySpend: number;
    awayShare: number;
    monthAwaySpend: number;
    farthestTrip: GeoTrip | null;
    uniquePlaces: number;
  };
  concentration: {
    hhi: number;
    entropy: number;
    topCategory: CategoryBaseline | null;
    categories: CategoryBaseline[];
    topMerchant: { name: string; total: number; count: number; share: number } | null;
  };
  habits: {
    weekdays: WeekdayPoint[];
    worstDay: WeekdayPoint | null;
    weekendDailyAvg: number;
    weekdayDailyAvg: number;
    weekendRatio: number | null;
    microCount: number;
    microTotal: number;
    microShare: number;
    microThreshold: number;
    psychPriceCount: number;
    psychPriceShare: number;
    roundPriceCount: number;
    roundPriceShare: number;
    paydaySplashRatio: number | null;
    benford: BenfordResult;
  };
  verdicts: Verdict[];
  /** The narrator: one voice, maximum attitude, zero empathy. */
  voice: {
    name: string;
    tagline: string;
    intro: string[];
    outro: string;
    snap: string;
  };
  /** Quick one-liners ready to drop under dashboard/section widgets. */
  quips: {
    hero: string;
    savingsRate: string;
    budget: string;
    movements: string;
    dailyPace: string;
    accounts: string;
    goals: string;
    recurring: string;
    categories: string;
    reports: string;
    transactions: string;
  };
  /** Internal tag map by transaction ID for O(1) rendering in lists. */
  txTags: Record<number, TxTag>;
};

/** Filled by buildFinancialProfile so roastGoal knows the goal/income context. */
let goalCountRef: GoalView[] = [];
let goalRefIncome = 0;

const SEVERITY_WEIGHT: Record<Severity, number> = {
  nuclear: 0,
  spicy: 1,
  petty: 2,
  suspicious: 3,
};

const DAY_LABELS: Array<[string, string]> = [
  ["Lunes", "Lun"],
  ["Martes", "Mar"],
  ["Miércoles", "Mié"],
  ["Jueves", "Jue"],
  ["Viernes", "Vie"],
  ["Sábado", "Sáb"],
  ["Domingo", "Dom"],
];

/** Mon = 0 … Sun = 6 (UTC-safe). */
function mondayIndex(dateISO: string) {
  const day = new Date(`${dateISO.slice(0, 10)}T00:00:00Z`).getUTCDay();
  return (day + 6) % 7;
}

function dayOfMonth(dateISO: string) {
  return Number(dateISO.slice(8, 10)) || 1;
}

function coordsOf(tx: Pick<TransactionRow, "location" | "latitude" | "longitude">) {
  if (isOnlinePlace(tx.location)) return null;
  if (tx.latitude !== null && tx.longitude !== null && Number.isFinite(tx.latitude) && Number.isFinite(tx.longitude)) {
    return { lat: tx.latitude, lon: tx.longitude };
  }
  const resolved = resolvePlace(tx.location);
  if (resolved && resolved.lat !== null && resolved.lon !== null) {
    return { lat: resolved.lat, lon: resolved.lon };
  }
  return null;
}

function formatKm(km: number, locale: string) {
  return `${formatNumber(Math.round(km), locale)} km`;
}

export async function buildFinancialProfile(uid: number, month: string): Promise<FinancialProfile> {
  const [settings, allAccounts, allCategories, allTx, monthBudgets, allGoals] = await Promise.all([
    getSettings(uid),
    getAccounts(uid, { includeArchived: true }),
    getCategories(uid),
    getAllTransactionsForProfile(uid),
    getBudgets(uid, month),
    getGoalList(uid),
  ]);

  const { currency, locale } = settings;
  const fm = (v: number, opts?: Parameters<typeof formatMoney>[3]) => formatMoney(v, currency, locale, opts);
  const fp = (v: number) => formatPercent(v, locale);
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

  const activeAccounts = allAccounts.filter((a) => !a.archived);
  const archivedAccounts = allAccounts.filter((a) => a.archived);

  const expenses = allTx.filter((t) => t.type === "expense");
  const incomes = allTx.filter((t) => t.type === "income");
  const transfers = allTx.filter((t) => t.type === "transfer");

  const monthExpenses = expenses.filter((t) => t.date.startsWith(month));
  const monthIncomes = incomes.filter((t) => t.date.startsWith(month));

  const daysTotal = daysInMonthKey(month);
  const elapsed = daysElapsedInMonth(month);
  const isCurrent = month === currentMonthKey();
  const isPartialMonth = isCurrent && elapsed < daysTotal;

  /* -------------------------------- balances ------------------------------- */
  const netWorth = sum(activeAccounts.map((a) => a.balance));
  const liquidBalance = sum(
    activeAccounts.filter((a) => a.type === "checking" || a.type === "savings" || a.type === "cash").map((a) => a.balance),
  );
  const creditDebt = sum(activeAccounts.filter((a) => a.balance < 0).map((a) => Math.abs(a.balance)));
  const investmentBalance = sum(activeAccounts.filter((a) => a.type === "investment").map((a) => a.balance));
  const cashBalance = sum(activeAccounts.filter((a) => a.type === "cash").map((a) => a.balance));
  const checkingBalance = sum(activeAccounts.filter((a) => a.type === "checking").map((a) => a.balance));
  const netWorthPerAccount = activeAccounts.length > 0 ? netWorth / activeAccounts.length : 0;
  const microAccounts = activeAccounts.filter((a) => Math.abs(a.balance) < 350).length;
  const dormantAccounts = activeAccounts.filter((a) => a.movements === 0).length;
  const idleCheckingCostYear = checkingBalance > 3000 ? (checkingBalance - 3000) * 0.03 : 0;

  /* ---------------------------- monthly baseline --------------------------- */
  const byMonth = new Map<string, { expense: number; income: number }>();
  for (const t of allTx) {
    if (t.type === "transfer") continue;
    const mk = t.date.slice(0, 7);
    const bucket = byMonth.get(mk) ?? { expense: 0, income: 0 };
    if (t.type === "expense") bucket.expense += t.amount;
    else if (t.type === "income") bucket.income += t.amount;
    byMonth.set(mk, bucket);
  }

  // Completed prior months strictly before `month` for unbiased baseline
  const priorMonthKeys = [...byMonth.keys()].filter((mk) => mk < month).sort();
  const priorMonths = priorMonthKeys.map((mk) => {
    const b = byMonth.get(mk)!;
    return { month: mk, expense: b.expense, income: b.income, net: b.income - b.expense };
  });

  const histExpenses = priorMonths.map((p) => p.expense);
  const histIncomes = priorMonths.map((p) => p.income);
  const histNets = priorMonths.map((p) => p.net);

  const histExpenseMean = mean(histExpenses);
  const histExpenseStd = sampleStdDev(histExpenses);
  const histExpenseMedian = median(histExpenses);
  const histExpenseCv = coefficientOfVariation(histExpenses);
  const histIncomeMean = mean(histIncomes);
  const histNetMean = mean(histNets);

  const curExpense = sum(monthExpenses.map((t) => t.amount));
  const curIncome = sum(monthIncomes.map((t) => t.amount));
  const curNet = curIncome - curExpense;
  const savingsRate = curIncome > 0 ? curNet / curIncome : curExpense > 0 ? -1 : 0;

  const expenseZ = priorMonths.length >= 2 ? zScore(curExpense, histExpenseMean, histExpenseStd) : null;
  const expenseDeltaPct = histExpenseMean > 0 ? (curExpense - histExpenseMean) / histExpenseMean : null;

  const projectedExpense =
    elapsed > 0 && isPartialMonth ? (curExpense / elapsed) * daysTotal : curExpense;
  const projectedZ =
    priorMonths.length >= 2 ? zScore(projectedExpense, histExpenseMean, histExpenseStd) : null;
  const projectedDeltaPct =
    histExpenseMean > 0 ? (projectedExpense - histExpenseMean) / histExpenseMean : null;

  // Month-to-date apples-to-apples comparison (e.g. days 1..N of every prior month vs days 1..N of current month)
  const cutoffDay = Math.max(elapsed, 1);
  const mtdPriorValues = priorMonthKeys.map((mk) =>
    sum(expenses.filter((t) => t.date.startsWith(mk) && dayOfMonth(t.date) <= cutoffDay).map((t) => t.amount)),
  );
  const mtdPriorMean = mean(mtdPriorValues);
  const mtdPriorStd = sampleStdDev(mtdPriorValues);
  const mtdZ = mtdPriorValues.length >= 2 ? zScore(curExpense, mtdPriorMean, mtdPriorStd) : null;
  const mtdDeltaPct = mtdPriorMean > 0 ? (curExpense - mtdPriorMean) / mtdPriorMean : null;

  const driftPerMonth = priorMonths.length >= 3 ? linearSlope(histExpenses) : 0;
  const refIncome = curIncome > 0 ? curIncome : histIncomeMean;
  const burnRatio = refIncome > 0 ? curExpense / refIncome : 0;
  const monthlyBurn = histExpenseMean > 0 ? histExpenseMean : curExpense;
  const runwayMonths = monthlyBurn > 0 && liquidBalance > 0 ? liquidBalance / monthlyBurn : null;

  /* -------------------------- ticket distribution -------------------------- */
  const expenseAmounts = expenses.map((t) => t.amount);
  const sortedTickets = sortAsc(expenseAmounts);
  const tMean = mean(expenseAmounts);
  const tStd = sampleStdDev(expenseAmounts);
  const tMad = mad(expenseAmounts);
  const fences = iqrFences(sortedTickets);
  const tGini = gini(expenseAmounts);

  const outliers: OutlierDot[] = expenses
    .map((t) => {
      const z = expenses.length >= 5 ? zScore(t.amount, tMean, tStd) : null;
      const mz = expenses.length >= 5 ? modifiedZScore(t.amount, fences.med, tMad) : null;
      const pct = percentileRank(sortedTickets, t.amount);
      return {
        id: t.id,
        date: t.date,
        description: t.description || "Movimiento",
        merchant: t.merchant,
        amount: t.amount,
        z,
        modZ: mz,
        percentile: pct,
        categoryIcon: t.categoryIcon,
        categoryColor: t.categoryColor,
        inSelectedMonth: t.date.startsWith(month),
      };
    })
    .filter(
      (d) =>
        expenses.length >= 6 &&
        (d.amount > fences.upper || (d.z !== null && d.z >= 1.8) || (d.modZ !== null && d.modZ >= 3.5)),
    )
    .sort((a, b) => b.amount - a.amount);

  const monthOutliers = outliers.filter((o) => o.inSelectedMonth);

  /* --------------------------- geographic profile -------------------------- */
  const physicalExpenses = expenses.filter(
    (t) => t.location && t.location.trim() && !isOnlinePlace(t.location),
  );

  // Resolve coordinates for every distinct place: stored coords → offline
  // gazetteer → geocode cache (DB only, never the network while rendering).
  const distinctPlaces = [...new Set(physicalExpenses.map((t) => t.location!.trim()))];
  const cachedCoords = await cachedCoordsMany(distinctPlaces);
  const placeCoords = new Map<string, { lat: number; lon: number } | null>();
  for (const place of distinctPlaces) {
    const fromRow = physicalExpenses.find(
      (t) => t.location?.trim() === place && t.latitude !== null && t.longitude !== null,
    );
    if (fromRow && fromRow.latitude !== null && fromRow.longitude !== null) {
      placeCoords.set(place, { lat: fromRow.latitude, lon: fromRow.longitude });
      continue;
    }
    const offlineHit = resolvePlace(place);
    if (offlineHit && offlineHit.lat !== null && offlineHit.lon !== null) {
      placeCoords.set(place, { lat: offlineHit.lat, lon: offlineHit.lon });
      continue;
    }
    const cached = cachedCoords.get(normalizePlaceKey(place));
    placeCoords.set(place, cached ? { lat: cached.lat, lon: cached.lon } : null);
  }

  const placeCounts = new Map<string, number>();
  for (const t of physicalExpenses) {
    const key = normalizePlaceKey(t.location!);
    placeCounts.set(key, (placeCounts.get(key) ?? 0) + 1);
  }

  // --- home (hábitat natural) ---
  let homeName: string | null = null;
  let homeSource: "manual" | "inferred" | "none" = "none";
  let homeLat: number | null = null;
  let homeLon: number | null = null;

  if (settings.homeLocation && settings.homeLocation.trim() && !isOnlinePlace(settings.homeLocation)) {
    homeName = settings.homeLocation.trim();
    homeSource = "manual";
    const offlineHome = resolvePlace(homeName);
    if (offlineHome && offlineHome.lat !== null && offlineHome.lon !== null) {
      homeLat = offlineHome.lat;
      homeLon = offlineHome.lon;
    } else {
      const cached = cachedCoords.get(normalizePlaceKey(homeName));
      if (cached) {
        homeLat = cached.lat;
        homeLon = cached.lon;
        homeName = cached.displayName.split(",")[0] || homeName;
      }
    }
  } else if (placeCounts.size > 0) {
    const topPlace = [...placeCounts.entries()].sort((a, b) => b[1] - a[1])[0][0];
    const label = distinctPlaces.find((p) => normalizePlaceKey(p) === topPlace) ?? topPlace;
    homeName = label;
    homeSource = "inferred";
    // Frequency-weighted: every located expense votes, not every distinct
    // place. Otherwise one weekend in Ibiza weighs the same as 118 Madrid
    // groceries and the "home" centroid lands in the sea.
    const allCoords: Array<{ lat: number; lon: number }> = [];
    for (const t of physicalExpenses) {
      const c = placeCoords.get(t.location!.trim());
      if (c) allCoords.push(c);
    }
    const centroid = medianCentroid(allCoords);
    if (centroid) {
      homeLat = centroid.lat;
      homeLon = centroid.lon;
    } else {
      homeLat = placeCoords.get(label)?.lat ?? null;
      homeLon = placeCoords.get(label)?.lon ?? null;
    }
  }

  const zonePoints: ZonePoint[] = physicalExpenses.flatMap((t) => {
    const coords = placeCoords.get(t.location!.trim());
    if (!coords) return [];
    return [{ place: t.location!.trim(), lat: coords.lat, lon: coords.lon, amount: t.amount, date: t.date, txId: t.id }];
  });

  const zone = computeZone({
    homeLat,
    homeLon,
    homeName,
    homeSource,
    points: zonePoints,
    totalExpense: sum(expenseAmounts),
  });

  const homeKey = homeName ? normalizePlaceKey(homeName) : null;
  const secondHomeKeys = new Set(zone.secondHomes.map((s) => normalizePlaceKey(s.place)));
  let homeCount = 0;

  const trips: GeoTrip[] = [];
  for (const t of physicalExpenses) {
    const label = t.location!.trim();
    const coords = placeCoords.get(label);
    const dist =
      coords && homeLat !== null && homeLon !== null
        ? haversineKm(homeLat, homeLon, coords.lat, coords.lon)
        : null;
    const key = normalizePlaceKey(label);
    const isHome = homeKey !== null && key === homeKey;
    if (isHome) {
      homeCount += 1;
      continue;
    }
    if (secondHomeKeys.has(key)) continue; // segunda residencia: no es un viaje
    const isAway = dist === null ? homeKey !== null : dist > zone.radiusKm;
    if (!isAway) {
      if (dist !== null) homeCount += 1; // dentro del radio cuenta como zona común
      continue;
    }
    trips.push({
      txId: t.id,
      date: t.date,
      location: label,
      description: t.description || "Movimiento",
      merchant: t.merchant,
      amount: t.amount,
      distanceKm: dist !== null ? Math.round(dist) : null,
      inSelectedMonth: t.date.startsWith(month),
      categoryIcon: t.categoryIcon,
    });
  }

  trips.sort((a, b) => (b.distanceKm ?? -1) - (a.distanceKm ?? -1) || b.amount - a.amount);
  const monthTrips = trips.filter((tr) => tr.inSelectedMonth);
  const totalAwaySpend = sum(trips.map((tr) => tr.amount));
  const monthAwaySpend = sum(monthTrips.map((tr) => tr.amount));
  const totalExpenseAllTime = sum(expenseAmounts);
  const awayShare = totalExpenseAllTime > 0 ? totalAwaySpend / totalExpenseAllTime : 0;
  const homeShare = physicalExpenses.length > 0 ? homeCount / physicalExpenses.length : 0;
  const farthestTrip = trips[0] ?? null;
  const radiusP80Km = zone.radiusKm;

  /* -------------------------- category baselines --------------------------- */
  const catBaselines: CategoryBaseline[] = allCategories
    .filter((c) => c.kind === "expense")
    .map((cat) => {
      const catTx = expenses.filter((t) => t.categoryId === cat.id);
      const curTx = catTx.filter((t) => t.date.startsWith(month));
      const currentMonth = sum(curTx.map((t) => t.amount));
      const priorVals = priorMonthKeys.map((mk) =>
        sum(catTx.filter((t) => t.date.startsWith(mk)).map((t) => t.amount)),
      );
      const histMean = mean(priorVals);
      const histStd = sampleStdDev(priorVals);
      const z = priorVals.length >= 2 ? zScore(currentMonth, histMean, histStd) : null;
      const deltaPct = histMean > 0 ? (currentMonth - histMean) / histMean : null;
      const amounts = catTx.map((t) => t.amount);
      const f = iqrFences(sortAsc(amounts));
      const share = curExpense > 0 ? currentMonth / curExpense : 0;
      const totalAllTime = sum(amounts);

      let severity: Severity = "suspicious";
      let quip = "Dentro de la banda normal. Aburrido pero sospechoso.";
      if (currentMonth === 0 && histMean > 25) {
        severity = "suspicious";
        quip = isPartialMonth
          ? `0 € aún (tu media es ${fm(histMean)}). No cantes victoria, estamos a día ${elapsed}.`
          : `Cero euros aquí frente a ${fm(histMean)} de media. ¿Rehabilitación o pagando en negro?`;
      } else if (z !== null && z >= 1.5) {
        severity = z >= 2.2 ? "nuclear" : "spicy";
        quip = `Descontrol en ${cat.name}: ${fmtZ(z)} sobre tu media (${fm(histMean)}).`;
      } else if (deltaPct !== null && deltaPct >= 0.25 && currentMonth > 30) {
        severity = "spicy";
        quip = `+${fp(deltaPct)} sobre tu media habitual (${fm(histMean)}).`;
      } else if (!isPartialMonth && z !== null && z <= -1) {
        severity = "suspicious";
        quip = `${fmtZ(z)} bajo tu media. ¿Austeridad repentina?`;
      } else if (share >= 0.45 && currentMonth > 0) {
        severity = "spicy";
        quip = `Se come el ${fp(share)} de todo tu mes. Monopolio total.`;
      } else if (catTx.length === 0) {
        severity = "petty";
        quip = "Categoría decorativa: 0 movimientos en toda tu vida.";
      }

      return {
        id: cat.id,
        name: cat.name,
        icon: cat.icon,
        color: cat.color,
        kind: cat.kind,
        currentMonth,
        currentCount: curTx.length,
        histMean,
        histStd,
        histMonths: priorVals.length,
        ticketMedian: f.med,
        ticketMad: mad(amounts),
        ticketQ3: f.q3,
        ticketCount: catTx.length,
        z,
        deltaPct,
        share,
        totalAllTime,
        quip,
        severity,
      };
    })
    .sort((a, b) => b.currentMonth - a.currentMonth || b.totalAllTime - a.totalAllTime);

  const activeShares = catBaselines.map((c) => c.share).filter((s) => s > 0);
  const uncatCur = sum(monthExpenses.filter((t) => !t.categoryId).map((t) => t.amount));
  if (curExpense > 0 && uncatCur > 0) activeShares.push(uncatCur / curExpense);
  const hhi = herfindahlIndex(activeShares);
  const entropy = shannonEntropyNormalized(activeShares);
  const topCategory = catBaselines[0]?.currentMonth > 0 ? catBaselines[0] : null;

  // Top merchant across all history
  const merchantTotals = new Map<string, { label: string; total: number; count: number }>();
  for (const t of expenses) {
    const label = (t.merchant ?? "").trim() || (t.description ?? "").trim();
    if (!label) continue;
    const key = label.toLowerCase();
    const row = merchantTotals.get(key) ?? { label, total: 0, count: 0 };
    row.total += t.amount;
    row.count += 1;
    merchantTotals.set(key, row);
  }
  const topMerchantRaw = [...merchantTotals.values()]
    .filter((m) => m.count >= 2)
    .sort((a, b) => b.count - a.count || b.total - a.total)[0];
  const topMerchant =
    topMerchantRaw && totalExpenseAllTime > 0
      ? {
          name: topMerchantRaw.label,
          total: topMerchantRaw.total,
          count: topMerchantRaw.count,
          share: topMerchantRaw.total / totalExpenseAllTime,
        }
      : null;

  /* ------------------------ temporal & habit profile ----------------------- */
  const dayBuckets = Array.from({ length: 7 }, (_, i) => ({
    index: i,
    label: DAY_LABELS[i][0],
    short: DAY_LABELS[i][1],
    total: 0,
    count: 0,
    uniqueDates: new Set<string>(),
    isWeekend: i >= 5,
  }));
  for (const t of expenses) {
    const idx = mondayIndex(t.date);
    dayBuckets[idx].total += t.amount;
    dayBuckets[idx].count += 1;
    dayBuckets[idx].uniqueDates.add(t.date.slice(0, 10));
  }
  // Count actual calendar occurrences of each weekday across user's date span
  const allDates = expenses.map((t) => t.date.slice(0, 10)).sort();
  const calCounts = Array<number>(7).fill(0);
  if (allDates.length > 0) {
    const start = new Date(`${allDates[0]}T00:00:00Z`);
    const end = new Date(`${allDates[allDates.length - 1]}T00:00:00Z`);
    const spanDays = Math.min(2000, Math.round((end.getTime() - start.getTime()) / 86400000) + 1);
    for (let i = 0; i < spanDays; i += 1) {
      const d = new Date(start.getTime() + i * 86400000);
      calCounts[(d.getUTCDay() + 6) % 7] += 1;
    }
  }
  const weekdays: WeekdayPoint[] = dayBuckets.map((b, i) => ({
    index: b.index,
    label: b.label,
    short: b.short,
    total: b.total,
    count: b.count,
    avgPerActiveDay: b.uniqueDates.size > 0 ? b.total / b.uniqueDates.size : 0,
    avgPerCalendarDay: calCounts[i] > 0 ? b.total / calCounts[i] : 0,
    isWeekend: b.isWeekend,
  }));
  const worstDay =
    expenses.length > 0 ? [...weekdays].sort((a, b) => b.avgPerCalendarDay - a.avgPerCalendarDay)[0] : null;
  const wkndTotal = weekdays[5].total + weekdays[6].total;
  const wkndCal = calCounts[5] + calCounts[6];
  const wkdyTotal = sum(weekdays.slice(0, 5).map((d) => d.total));
  const wkdyCal = sum(calCounts.slice(0, 5));
  const weekendDailyAvg = wkndCal > 0 ? wkndTotal / wkndCal : 0;
  const weekdayDailyAvg = wkdyCal > 0 ? wkdyTotal / wkdyCal : 0;
  const weekendRatio = weekdayDailyAvg > 0 && wkndCal > 0 ? weekendDailyAvg / weekdayDailyAvg : null;

  // Micro-expenses ("gastos hormiga"): <= max(15, P25 capped at 25)
  const microThreshold = 20;
  const microList = expenses.filter((t) => t.amount <= microThreshold);
  const microTotal = sum(microList.map((t) => t.amount));
  const microShare = totalExpenseAllTime > 0 ? microTotal / totalExpenseAllTime : 0;

  // Psychological pricing (.99, .95, .90) vs round numbers (.00)
  const psychList = expenses.filter((t) => {
    const cents = Math.round((t.amount % 1) * 100);
    return cents === 99 || cents === 95 || cents === 90;
  });
  const roundList = expenses.filter((t) => Math.abs(t.amount - Math.round(t.amount)) < 1e-6 && t.amount >= 10);
  const psychPriceShare = expenses.length > 0 ? psychList.length / expenses.length : 0;
  const roundPriceShare = expenses.length > 0 ? roundList.length / expenses.length : 0;

  // Payday splash: average daily spend in the 3 days following a major income (>= 50% of avg income) vs other days
  const bigPayDates = incomes
    .filter((t) => t.amount >= Math.max(500, (histIncomeMean || curIncome) * 0.45))
    .map((t) => Date.parse(`${t.date.slice(0, 10)}T00:00:00Z`));
  let paydaySpend = 0;
  let paydayDays = 0;
  let otherSpend = 0;
  let otherDays = 0;
  if (bigPayDates.length >= 2 && allDates.length > 0) {
    const spendByDay = new Map<string, number>();
    for (const t of expenses) {
      const k = t.date.slice(0, 10);
      spendByDay.set(k, (spendByDay.get(k) ?? 0) + t.amount);
    }
    const isNearPayday = (ms: number) => bigPayDates.some((p) => ms >= p && ms - p <= 2 * 86400000);
    const start = Date.parse(`${allDates[0]}T00:00:00Z`);
    const end = Date.parse(`${allDates[allDates.length - 1]}T00:00:00Z`);
    const totalDays = Math.min(1500, Math.round((end - start) / 86400000) + 1);
    for (let i = 0; i < totalDays; i += 1) {
      const ms = start + i * 86400000;
      const iso = new Date(ms).toISOString().slice(0, 10);
      const amt = spendByDay.get(iso) ?? 0;
      if (isNearPayday(ms)) {
        paydaySpend += amt;
        paydayDays += 1;
      } else {
        otherSpend += amt;
        otherDays += 1;
      }
    }
  }
  const paydaySplashRatio =
    paydayDays > 0 && otherDays > 0 && otherSpend > 0
      ? paydaySpend / paydayDays / (otherSpend / otherDays)
      : null;

  const benford = benfordTest(expenseAmounts);

  /* ------------------------------ inline tags ------------------------------ */
  const txTags: Record<number, TxTag> = {};
  const awayById = new Map(trips.map((tr) => [tr.txId, tr]));
  const catById = new Map(catBaselines.map((c) => [c.id, c]));

  for (const t of allTx) {
    if (t.type === "transfer") {
      if (t.amount <= 25) {
        txTags[t.id] = {
          label: "🤡 micro-traspaso",
          tone: "petty",
          title: `Mover ${fm(t.amount)} de tu bolsillo izquierdo al derecho no genera riqueza.`,
        };
      }
      continue;
    }
    if (t.type !== "expense") continue;
    const trip = awayById.get(t.id);
    const shareLiquid = liquidBalance > 0 ? t.amount / liquidBalance : 0;
    const shareIncome = refIncome > 0 ? t.amount / refIncome : 0;
    const z = expenses.length >= 5 ? zScore(t.amount, tMean, tStd) : null;
    const pct = sortedTickets.length >= 5 ? percentileRank(sortedTickets, t.amount) : 0;

    if (trip) {
      txTags[t.id] = {
        label: trip.distanceKm ? `✈️ ${formatKm(trip.distanceKm, locale)}` : `✈️ ${trip.location}`,
        tone: "nuclear",
        title: `¿Cómo coño te pudiste permitir este viaje? Gasto fuera de ${homeName ?? "tu zona habitual"}.`,
      };
    } else if (shareLiquid >= 0.15 || (shareIncome >= 0.3 && t.amount > 100)) {
      txTags[t.id] = {
        label: `🚨 ${fp(shareIncome >= 0.3 ? shareIncome : shareLiquid)}`,
        tone: "nuclear",
        title: `No puedes permitirte eso: ${fm(t.amount)} = ${fp(shareIncome)} del ingreso / ${fp(shareLiquid)} de tu liquidez.`,
      };
    } else if (z !== null && z >= 1.8) {
      txTags[t.id] = {
        label: `👑 ${fmtZ(z)}`,
        tone: "spicy",
        title: `Oh vaya, perdone usted, Tío Gilito. Percentil P${Math.round(pct)} de tus gastos.`,
      };
    } else if (t.categoryId) {
      const cb = catById.get(t.categoryId);
      const cz = cb && cb.ticketCount >= 4 ? modifiedZScore(t.amount, cb.ticketMedian, cb.ticketMad) : null;
      if (cz !== null && cz >= 3.0 && t.amount > cb!.ticketQ3) {
        txTags[t.id] = {
          label: `🔥 P${Math.round(pct)}`,
          tone: "spicy",
          title: `Tío Gilito en ${cb!.name}: ${fm(t.amount)} frente a tu mediana de ${fm(cb!.ticketMedian)}.`,
        };
      } else if (t.amount <= 5) {
        txTags[t.id] = {
          label: "🐜 hormiga",
          tone: "petty",
          title: `¿Abriste una app con Argon2id de 1 GiB para apuntar ${fm(t.amount)}?`,
        };
      } else {
        const cents = Math.round((t.amount % 1) * 100);
        if (cents === 99 || cents === 95) {
          txTags[t.id] = {
            label: `🎯 ,${cents}`,
            tone: "petty",
            title: "Víctima de libro del precio psicológico.",
          };
        }
      }
    }
  }

  /* --------------------------- build verdicts list ------------------------- */
  const totalGoalSaved = sum(allGoals.map((g) => g.savedAmount));
  const totalGoalTarget = sum(allGoals.map((g) => g.targetAmount));

  const verdicts: Verdict[] = [];

  // 0. Empty state roast
  if (allTx.length === 0) {
    verdicts.push({
      id: "empty-life",
      domain: "behavior",
      severity: "suspicious",
      emoji: "🦗",
      headline: "Cero movimientos. ¿Vives de la fotosíntesis?",
      roast:
        "No puedo hacerte un perfilado forense si no apuntas nada. O eres un monje asceta, o te da pánico ver la cifra real en pantalla.",
      evidence: ["n = 0", "σ = indefinida", `${activeAccounts.length} cuenta${activeAccounts.length === 1 ? "" : "s"}`],
      formula: "Tamaño muestral n = 0. Ni Bayes ni un tarotista pueden estimar tu ruina todavía.",
      href: `/transacciones?nuevo=1&m=${month}`,
      cta: "Confesar primer gasto",
    });
  }

  // 1. GEOGRAPHIC ANOMALIES — "¿Cómo coño te pudiste permitir este viaje?"
  if (trips.length > 0) {
    const activeTrips = monthTrips.length > 0 ? monthTrips : trips;
    const showcase = activeTrips[0];
    const places = [...new Set(activeTrips.map((tr) => tr.location))];
    const spent = monthTrips.length > 0 ? monthAwaySpend : totalAwaySpend;
    const isThisMonth = monthTrips.length > 0;
    const bestCluster = zone.trips[0];
    const distLabel = showcase.distanceKm !== null ? formatKm(showcase.distanceKm, locale) : "fuera de tu zona";
    const pctInc = refIncome > 0 ? spent / refIncome : 0;
    const clusterLine = bestCluster
      ? ` Viaje detectado: ${bestCluster.dayCount} día${bestCluster.dayCount === 1 ? "" : "s"} en ${bestCluster.place} (${fm(bestCluster.total)}).`
      : "";

    verdicts.push({
      id: "geo-travel-roast",
      domain: "geo",
      severity: "nuclear",
      emoji: "✈️",
      headline: "¿Cómo coño te pudiste permitir este viaje?",
      roast: isThisMonth
        ? `El ${fp(homeShare)} de tus gastos físicos ocurren en tu zona común (${homeName}, radio ${zone.radiusKm} km), pero este mes apareciste en ${places.join(", ")} dejándote ${fm(spent)}.${clusterLine} Muy bien, Willy Fog, ¿y el colchón de emergencia qué tal?`
        : `Tu hábitat natural es ${homeName} (${fp(homeShare)} de tus tickets dentro de un radio de ${zone.radiusKm} km), pero te has escapado a ${places.slice(0, 3).join(", ")} dejando ${fm(spent)} lejos de casa (${activeTrips.length} cargos).${clusterLine} El jet lag se pasa; el extracto no.`,
      evidence: [
        showcase.distanceKm !== null ? `${distLabel} de ${homeName} (máx. del periodo)` : `fuera de ${homeName}`,
        `zona común: ${zone.radiusKm} km`,
        `${activeTrips.length} cargo${activeTrips.length === 1 ? "" : "s"}`,
        fm(spent),
        ...(pctInc > 0 ? [`${fp(pctInc)} de 1 mes de ingreso`] : []),
      ],
      formula: `Radio de tu zona = clamp(radio mínimo que cubre el 70% de tus ${zone.locatedCount} gastos con coordenadas, 50, 300) = ${zone.radiusKm} km (${zone.radiusBasis}). Distancias por Haversine desde tu centroide (${homeLat?.toFixed(2)}°, ${homeLon?.toFixed(2)}°): P50=${zone.p50Km} km, P80=${zone.p80Km} km, P95=${zone.p95Km} km. Dentro del radio: ${zone.insideCount}/${zone.locatedCount} (${fp(zone.insideShare)}).${zone.trips.length > 0 ? ` Viajes reconstruidos (días consecutivos): ${zone.trips.map((c) => `${c.place} ${c.dayCount}d/${fm(c.total)}`).join("; ")}.` : ""}`,
      href: `/transacciones/${showcase.txId}`,
      cta: `Inspeccionar gasto en ${showcase.location}`,
    });
  } else if (expenses.length >= 5 && physicalExpenses.length === 0) {
    verdicts.push({
      id: "geo-missing",
      domain: "geo",
      severity: "petty",
      emoji: "🕶️",
      headline: "Sin ubicaciones. ¿Qué estás ocultando, Jason Bourne?",
      roast: `Tienes ${expenses.length} gastos y en ninguno pones la ciudad. Escribe cualquier lugar («La Orotava», «Williston, Dakota del Norte»…) y lo geocodifico con OpenStreetMap para poder juzgar tus escapadas con trigonometría esférica.`,
      evidence: [`0 / ${expenses.length} geolocalizados`, "0 km auditados", "API: Nominatim/Photon/Open-Meteo"],
      formula: "Cobertura geográfica = 0%. Se requiere ≥1 gasto físico para inferir el centroide mediano y el radio de tu zona común.",
      href: `/transacciones?nuevo=1&m=${month}`,
      cta: "Añadir gasto con ciudad",
    });
  }

  if (zone.secondHomes.length > 0) {
    const sh = zone.secondHomes[0];
    verdicts.push({
      id: "geo-second-home",
      domain: "geo",
      severity: "spicy",
      emoji: "🏡",
      headline: `${sh.place} ya no es un viaje, es tu segunda residencia`,
      roast: `${sh.count} gastos en ${sh.place} repartidos en ${sh.months} meses distintos (${fm(sh.total)}), a ${formatKm(sh.distanceKm, locale)} de ${homeName}. Cuando un sitio aparece tanto, deja de ser «escapada» y pasa a ser «doble vida». No lo cuento como viaje, pero tampoco lo dejo pasar.`,
      evidence: [`${sh.count} visitas`, `${sh.months} meses`, formatKm(sh.distanceKm, locale), fm(sh.total)],
      formula: `Regla: lugar a >${zone.radiusKm} km con ≥3 gastos en ≥2 meses distintos = segunda residencia (no viaje).`,
      href: `/transacciones?q=${encodeURIComponent(sh.place)}&m=todo`,
      cta: `Ver tus ${sh.count} visitas a ${sh.place}`,
    });
  }

  // 2. ACCOUNT COMPLEXITY — "Tu nivel económico no justifica una complejidad financiera tan alta"
  const overComplex =
    (activeAccounts.length >= 5 && netWorthPerAccount < 15000) ||
    (activeAccounts.length >= 4 && netWorthPerAccount < 8000) ||
    (activeAccounts.length >= 3 && netWorthPerAccount < 4000) ||
    (activeAccounts.length >= 2 && netWorth <= 500) ||
    dormantAccounts >= 2;

  if (overComplex) {
    verdicts.push({
      id: "accounts-complexity",
      domain: "accounts",
      severity: activeAccounts.length >= 5 || netWorthPerAccount < 2000 ? "nuclear" : "spicy",
      emoji: "🏦",
      headline: "Tu nivel económico no justifica una complejidad financiera tan alta",
      roast: `Mantienes ${activeAccounts.length} cuentas activas${archivedAccounts.length > 0 ? ` (más ${archivedAccounts.length} archivadas)` : ""} para repartir ${fm(netWorth)}. Eso sale a ${fm(netWorthPerAccount)} por cuenta. Relaja, Warren Buffett de Hacendado, que no gestionas un fondo en las Islas Caimán.`,
      evidence: [
        `${activeAccounts.length} cuentas activas`,
        `${fm(netWorthPerAccount)} / cuenta`,
        ...(microAccounts > 0 ? [`${microAccounts} con <350 €`] : []),
        ...(dormantAccounts > 0 ? [`${dormantAccounts} muertas`] : []),
      ],
      formula: `Patrimonio neto (${fm(netWorth)}) ÷ ${activeAccounts.length} cuentas activas = ${fm(netWorthPerAccount)}/cuenta. Umbral de «complejidad justificada» para ${activeAccounts.length} cuentas: ${fm(activeAccounts.length >= 5 ? 15000 : activeAccounts.length === 4 ? 8000 : 4000)}/cuenta.`,
      href: "/cuentas",
      cta: "Auditar tus cuentas",
    });
  } else if (activeAccounts.length === 1 && netWorth > 15000) {
    verdicts.push({
      id: "accounts-single-mattress",
      domain: "accounts",
      severity: "petty",
      emoji: "🛏️",
      headline: "Todo en una sola cuenta. Qué valentía tan medieval.",
      roast: `${fm(netWorth)} aparcados en una única cuenta como quien mete billetes debajo del colchón. El día que te clonen la tarjeta vas a descubrir el concepto de diversificación.`,
      evidence: ["1 cuenta", fm(netWorth), "HHI cuentas = 10.000"],
      formula: `Concentración de saldo HHI = 10.000/10.000 con ${fm(netWorth)} expuestos en un único punto de fallo.`,
      href: "/cuentas",
      cta: "Ver cuenta",
    });
  }

  // 3. AFFORDABILITY — "No puedes permitirte eso"
  const biggestMonthExp = [...monthExpenses].sort((a, b) => b.amount - a.amount)[0];
  const biggestShareLiquid = biggestMonthExp && liquidBalance > 0 ? biggestMonthExp.amount / liquidBalance : 0;
  const biggestShareIncome = biggestMonthExp && refIncome > 0 ? biggestMonthExp.amount / refIncome : 0;
  const monthOverdraft = curExpense > 0 && ((curIncome > 0 && curExpense / curIncome >= 0.85) || (liquidBalance > 0 && curExpense / liquidBalance >= 0.25));

  if (biggestMonthExp && (biggestShareLiquid >= 0.12 || biggestShareIncome >= 0.28 || netWorth < 0)) {
    verdicts.push({
      id: "affordability-big-ticket",
      domain: "affordability",
      severity: "nuclear",
      emoji: "🚨",
      headline: "No puedes permitirte eso",
      roast: `«${biggestMonthExp.description}» (${fm(biggestMonthExp.amount)}) se merienda el ${fp(biggestShareIncome > 0 ? biggestShareIncome : biggestShareLiquid)} de ${biggestShareIncome > 0 ? "tu ingreso mensual" : "todo tu dinero líquido"}. Tu cuenta te está mirando con los mismos ojos que tu madre cuando dices «era una inversión».`,
      evidence: [
        fm(biggestMonthExp.amount),
        ...(biggestShareIncome > 0 ? [`${fp(biggestShareIncome)} del ingreso`] : []),
        ...(biggestShareLiquid > 0 ? [`${fp(biggestShareLiquid)} de tu liquidez`] : []),
        `P${Math.round(percentileRank(sortedTickets, biggestMonthExp.amount))}`,
      ],
      formula: `${fm(biggestMonthExp.amount)} ÷ ingreso de referencia (${fm(refIncome)}) = ${fp(biggestShareIncome)}; ÷ saldo líquido (${fm(liquidBalance)}) = ${fp(biggestShareLiquid)}. Mediana por gasto: ${fm(fences.med)} (este es ${(fences.med > 0 ? biggestMonthExp.amount / fences.med : 1).toFixed(1)}× tu ticket mediano).`,
      href: `/transacciones/${biggestMonthExp.id}`,
      cta: "Mirar el destrozo",
    });
  } else if (monthOverdraft) {
    verdicts.push({
      id: "affordability-month-burn",
      domain: "affordability",
      severity: "nuclear",
      emoji: "🔥",
      headline: "No puedes permitirte eso",
      roast: `En ${monthLabel(month, locale)} ya has quemado ${fm(curExpense)}: el ${fp(burnRatio)} de tus ingresos${curNet < 0 ? ` (números rojos de ${fm(curNet)})` : ""}. Estás caminando por la cuerda floja con mocasines mojados.`,
      evidence: [
        `${fp(burnRatio)} del ingreso quemado`,
        `neto ${fm(curNet, { sign: true })}`,
        ...(runwayMonths !== null ? [`runway ${runwayMonths.toFixed(1)} meses`] : []),
      ],
      formula: `Gasto del mes (${fm(curExpense)}) ÷ ingreso (${fm(refIncome)}) = ${fp(burnRatio)} (umbral crítico ≥ 85%). Saldo líquido = ${fm(liquidBalance)}.`,
      href: `/transacciones?m=${month}&type=expense`,
      cta: "Ver todos los gastos",
    });
  }

  // 4. SPENDING MORE OR LESS THAN USUAL — "Tío Gilito" vs "Ahorrando? a quien quieres impresionar?"
  // Use apples-to-apples MTD comparison when the month is still in progress!
  const useMtd = isPartialMonth && mtdPriorValues.length >= 2 && mtdPriorMean > 0;
  const activeDelta = useMtd ? mtdDeltaPct : expenseDeltaPct;
  const activeZ = useMtd ? mtdZ : expenseZ;
  const activeBase = useMtd ? mtdPriorMean : histExpenseMean;
  const activeStd = useMtd ? mtdPriorStd : histExpenseStd;
  const scopeDesc = useMtd
    ? `los días 1–${elapsed} de tus ${priorMonths.length} meses anteriores`
    : `tus ${priorMonths.length} meses anteriores`;

  if (curExpense > 0 && activeDelta !== null && (activeDelta >= 0.1 || (activeZ !== null && activeZ >= 0.7))) {
    verdicts.push({
      id: "spending-high",
      domain: "spending",
      severity: activeZ !== null && activeZ >= 1.8 ? "nuclear" : "spicy",
      emoji: "🎩",
      headline: "Oh vaya, perdone usted, Tío Gilito",
      roast: `Llevas ${fm(curExpense)} cuando en ${scopeDesc} promediabas ${fm(activeBase)} (${fmtZ(activeZ)}, +${fp(activeDelta)}). ¿Has encontrado petróleo en el patio o simplemente te dio pereza cocinar?`,
      evidence: [
        `+${fp(activeDelta)} vs media`,
        `z = ${fmtZ(activeZ)}`,
        `media ${fm(activeBase)} ± ${fm(activeStd)}`,
        `n = ${priorMonths.length} meses`,
      ],
      formula: `(${fm(curExpense)} − ${fm(activeBase)}) ÷ ${fm(activeStd)} = ${fmtZ(activeZ)} comparando ${scopeDesc}.${isPartialMonth ? ` Proyección lineal a fin de mes: ${fm(projectedExpense)}.` : ""}`,
      href: `/informes?from=${shiftMonth(month, -5)}&to=${month}`,
      cta: "Ver tendencia",
    });
  } else if (curExpense > 0 && activeDelta !== null && (activeDelta <= -0.08 || (activeZ !== null && activeZ <= -0.6))) {
    verdicts.push({
      id: "spending-low",
      domain: "spending",
      severity: "suspicious",
      emoji: "🧐",
      headline: "¿Ahorrando? ¿A quién quieres impresionar?",
      roast: `Solo has gastado ${fm(curExpense)} frente a una media de ${fm(activeBase)} en ${scopeDesc} (${fmtZ(activeZ)}, ${fp(activeDelta)}). Qué sospechoso. O te olvidaste de apuntar la mitad de los tickets, o estás planeando una compra estúpidamente cara el viernes.`,
      evidence: [
        `${fp(activeDelta)} vs media`,
        `z = ${fmtZ(activeZ)}`,
        `tasa ahorro ${fp(savingsRate)}`,
        `n = ${priorMonths.length} meses`,
      ],
      formula: `(${fm(curExpense)} − ${fm(activeBase)}) ÷ ${fm(activeStd)} = ${fmtZ(activeZ)} comparando ${scopeDesc}.`,
      href: `/transacciones?m=${month}&type=expense`,
      cta: "Comprobar si falta algo",
    });
  } else if (curIncome > 0 && savingsRate >= 0.28) {
    verdicts.push({
      id: "savings-suspicious",
      domain: "spending",
      severity: "suspicious",
      emoji: "🧐",
      headline: "¿Ahorrando? ¿A quién quieres impresionar?",
      roast: `Tasa de ahorro del ${fp(savingsRate)} (${fm(curNet)} guardados de ${fm(curIncome)}). Tranquilo, gurú del FIRE, que la vida tampoco te da un trofeo por morir con el Excel más verde del cementerio.`,
      evidence: [`ahorro ${fp(savingsRate)}`, fm(curNet, { sign: true }), `ingreso ${fm(curIncome)}`],
      formula: `(${fm(curIncome)} − ${fm(curExpense)}) ÷ ${fm(curIncome)} = ${fp(savingsRate)} (≥ 28% activa alerta de tacañería sospechosa).`,
      href: "/objetivos",
      cta: "Al menos ponlo en un objetivo",
    });
  }

  // Also flag single ticket Tukey outliers ("Tío Gilito" on a specific ticket)
  if (outliers.length > 0 && (!verdicts.some((v) => v.id === "spending-high") || monthOutliers.length > 0)) {
    const topOut = monthOutliers[0] ?? outliers[0];
    if (!biggestMonthExp || topOut.id !== biggestMonthExp.id || !verdicts.some((v) => v.id === "affordability-big-ticket")) {
      verdicts.push({
        id: "ticket-outlier",
        domain: "transaction",
        severity: topOut.amount > fences.extremeUpper ? "nuclear" : "spicy",
        emoji: "👑",
        headline: "Oh vaya, perdone usted, Tío Gilito",
        roast: `«${topOut.description}» (${fm(topOut.amount)}) pulveriza tu valla superior de Tukey (${fm(fences.upper)}). Es más caro que el ${topOut.percentile.toFixed(1).replace(".", ",")}% de todos tus gastos históricos.`,
        evidence: [
          fm(topOut.amount),
          `z = ${fmtZ(topOut.z)}`,
          `M = ${fmtZ(topOut.modZ)}`,
          `P${Math.round(topOut.percentile)}`,
        ],
        formula: `Q1=${fm(fences.q1)}, Mediana=${fm(fences.med)}, Q3=${fm(fences.q3)}, IQR=${fm(fences.iqr)} → valla Tukey Q3+1,5·IQR = ${fm(fences.upper)}. MAD=${fm(tMad)}, z-modificado = ${fmtZ(topOut.modZ)}.`,
        href: `/transacciones/${topOut.id}`,
        cta: "Ver el capricho",
      });
    }
  }

  // 5. Partial month small-sample disclaimer roast
  if (isPartialMonth && elapsed <= 5 && curExpense > 0) {
    verdicts.push({
      id: "small-sample",
      domain: "behavior",
      severity: "petty",
      emoji: "📐",
      headline: `Estamos a día ${elapsed} y ya miras la proyección mensual`,
      roast: `Si extrapolo linealmente estos ${elapsed} día${elapsed === 1 ? "" : "s"} te saldrían ${fm(projectedExpense)} este mes, porque el alquiler cae el día 1. Por eso arriba te comparo contra los días 1–${elapsed} de meses previos, no como una app de finanzas barata.`,
      evidence: [`día ${elapsed} / ${daysTotal}`, `MTD ${fm(curExpense)}`, `naive ${fm(projectedExpense)}`],
      formula: `Extrapolación ingenua = (${fm(curExpense)} ÷ ${elapsed}) × ${daysTotal} = ${fm(projectedExpense)} (sesgada por costes fijos de día 1). Comparación MTD justa = días 1–${elapsed} (n=${mtdPriorValues.length} meses, μ=${fm(mtdPriorMean)}).`,
      href: `/informes?from=${shiftMonth(month, -5)}&to=${month}`,
      cta: "Ver serie completa",
    });
  }

  // 6. Idle checking cash opportunity cost
  if (idleCheckingCostYear >= 90) {
    verdicts.push({
      id: "idle-checking",
      domain: "accounts",
      severity: "petty",
      emoji: "🦥",
      headline: "Tu banco te manda un beso por dejarle dinero gratis",
      roast: `Tienes ${fm(checkingBalance)} durmiendo la siesta en cuenta corriente al 0%. Solo el exceso sobre 3.000 € te está costando ~${fm(idleCheckingCostYear)}/año en intereses que prefieres regalarle al consejero delegado del banco.`,
      evidence: [`${fm(checkingBalance)} al 0%`, `−${fm(idleCheckingCostYear)}/año`, "ref. 3% TAE"],
      formula: `(${fm(checkingBalance)} − ${fm(3000)} colchón operativo) × 0,03 = ${fm(idleCheckingCostYear)}/año de coste de oportunidad.`,
      href: "/cuentas",
      cta: "Mover ese dinero",
    });
  }

  // 7. Credit debt
  if (creditDebt > 0) {
    const debtRatio = refIncome > 0 ? creditDebt / refIncome : 0;
    verdicts.push({
      id: "credit-debt",
      domain: "accounts",
      severity: debtRatio >= 0.4 ? "nuclear" : "spicy",
      emoji: "💳",
      headline: debtRatio >= 0.4 ? "Viviendo a crédito como si no hubiera mañana" : "Ah, la vieja y confiable deuda de tarjeta",
      roast: `Debes ${fm(creditDebt)} en cuentas en negativo (${debtRatio > 0 ? fp(debtRatio) + " de un mes de ingresos" : "sin ingresos registrados"}). El interés compuesto es la octava maravilla del mundo, pero solo cuando juega a tu favor.`,
      evidence: [`−${fm(creditDebt)}`, ...(debtRatio > 0 ? [`${fp(debtRatio)} ingreso`] : [])],
      formula: `Suma de saldos negativos en cuentas activas = −${fm(creditDebt)}. Si refinancias a 18% TAE, serían ${fm(creditDebt * 0.18)}/año tirados.`,
      href: "/cuentas",
      cta: "Ver deuda",
    });
  }

  // 8. Category spike or monopoly (HHI)
  const spikyCat = catBaselines.find((c) => c.z !== null && c.z >= 1.5 && c.currentMonth > 40);
  if (spikyCat) {
    verdicts.push({
      id: `cat-spike-${spikyCat.id}`,
      domain: "category",
      severity: spikyCat.z! >= 2.3 ? "nuclear" : "spicy",
      emoji: spikyCat.icon,
      headline: `¿Qué demonios te pasó con ${spikyCat.name}?`,
      roast: `Llevas ${fm(spikyCat.currentMonth)} en ${spikyCat.name} frente a tu media histórica de ${fm(spikyCat.histMean)} ± ${fm(spikyCat.histStd)} (${fmtZ(spikyCat.z)}). Eso ya no es un gasto, es una fase emocional.`,
      evidence: [fmtZ(spikyCat.z), fm(spikyCat.currentMonth), `media ${fm(spikyCat.histMean)}`],
      formula: `z = (${fm(spikyCat.currentMonth)} − ${fm(spikyCat.histMean)}) ÷ ${fm(spikyCat.histStd)} = ${fmtZ(spikyCat.z)} (n = ${spikyCat.histMonths} meses).`,
      href: `/categorias/${spikyCat.id}?m=${month}`,
      cta: `Abrir ${spikyCat.name}`,
    });
  }

  if (hhi >= 2800 && topCategory && activeShares.length >= 2) {
    verdicts.push({
      id: "cat-hhi",
      domain: "category",
      severity: hhi >= 5000 ? "spicy" : "petty",
      emoji: "⚖️",
      headline: `Monopolio de ${topCategory.name}: la CNMC querría hablar contigo`,
      roast: `Índice Herfindahl-Hirschman de ${formatNumber(hhi, locale)} sobre 10.000 (en economía >2.500 ya es alta concentración). Solo ${topCategory.name} se traga el ${fp(topCategory.share)} de tu mes.`,
      evidence: [`HHI ${formatNumber(hhi, locale)}`, `entropía ${entropy.toFixed(2)}`, `${fp(topCategory.share)} en ${topCategory.name}`],
      formula: `HHI = Σ(cuota_i × 100)² = ${formatNumber(hhi, locale)}. Entropía de Shannon normalizada H/ln(${activeShares.length}) = ${entropy.toFixed(3)}.`,
      href: `/categorias/${topCategory.id}?m=${month}`,
      cta: "Ver reparto",
    });
  }

  // 9. Budget cruelty
  const blownBudgets = monthBudgets.filter((b) => b.spent > b.amount);
  const paranoidBudgets = monthBudgets.filter((b) => !isPartialMonth && b.amount > 0 && b.spent / b.amount < 0.25);
  if (blownBudgets.length > 0) {
    const worst = blownBudgets[0];
    const ratio = worst.spent / worst.amount;
    verdicts.push({
      id: "budget-blown",
      domain: "budget",
      severity: ratio >= 1.3 ? "nuclear" : "spicy",
      emoji: "💥",
      headline: "Tus presupuestos son pura ficción literaria",
      roast: `Has reventado ${blownBudgets.length} presupuesto${blownBudgets.length === 1 ? "" : "s"} este mes. El premio Nobel es para ${worst.categoryIcon} ${worst.categoryName}: ${fm(worst.spent)} sobre un límite de ${fm(worst.amount)} (${fp(ratio)}). ¿Para qué los pones si luego no te haces caso ni a ti mismo?`,
      evidence: [`${blownBudgets.length} rotos`, `${worst.categoryName} ${fp(ratio)}`, `+${fm(worst.spent - worst.amount)}`],
      formula: `${fm(worst.spent)} ÷ ${fm(worst.amount)} = ${fp(ratio)} (exceso = ${fm(worst.spent - worst.amount)}).`,
      href: `/presupuestos?m=${month}`,
      cta: "Enfrentarte a los presupuestos",
    });
  } else if (paranoidBudgets.length >= 2) {
    verdicts.push({
      id: "budget-paranoid",
      domain: "budget",
      severity: "suspicious",
      emoji: "🎭",
      headline: "Presupuestos con tanto margen que hasta yo los cumplo",
      roast: `Tienes ${paranoidBudgets.length} categorías por debajo del 25% de su límite. Ponerse objetivos facilísimos para sentirse responsable es un clásico del autoengaño.`,
      evidence: [`${paranoidBudgets.length} al <25%`, `${monthBudgets.length} totales`],
      formula: `${paranoidBudgets.map((b) => `${b.categoryName}: ${fp(b.spent / b.amount)}`).slice(0, 3).join(" · ")}.`,
      href: `/presupuestos?m=${month}`,
      cta: "Apretar límites",
    });
  } else if (monthBudgets.length === 0 && expenses.length >= 5) {
    verdicts.push({
      id: "budget-none",
      domain: "budget",
      severity: "petty",
      emoji: "🙈",
      headline: "Sin presupuestos. No puedes fallar si no hay examen, ¿eh?",
      roast: "No has puesto ni un solo límite este mes. Estrategia brillante: la ignorancia voluntaria mantiene la tasa de éxito al 100%.",
      evidence: ["0 presupuestos", `${monthExpenses.length} gastos este mes`],
      formula: "Presupuestos definidos = 0. Control preventivo = inexistente.",
      href: `/presupuestos?nuevo=1&m=${month}`,
      cta: "Crear uno ahora",
    });
  }

  // 10. Goals feasibility
  const impossibleGoals = allGoals
    .map((g) => {
      const rem = Math.max(g.targetAmount - g.savedAmount, 0);
      const mLeft = g.targetDate ? monthsUntil(g.targetDate) : null;
      const needed = mLeft !== null && rem > 0 ? rem / Math.max(mLeft, 1) : null;
      return { g, rem, mLeft, needed };
    })
    .filter((x) => x.rem > 0 && x.needed !== null && histNetMean > 0 && x.needed > histNetMean * 0.65);

  goalCountRef = allGoals;
  goalRefIncome = curIncome > 0 ? curIncome : histIncomeMean;
  const totalGoalMonthlyNeed = sum(
    allGoals
      .filter((g) => g.targetDate && g.savedAmount < g.targetAmount)
      .map((g) => (g.targetAmount - g.savedAmount) / Math.max(monthsUntil(g.targetDate!), 1)),
  );
  if (impossibleGoals.length > 0 || (totalGoalMonthlyNeed > 0 && histNetMean > 0 && totalGoalMonthlyNeed > histNetMean)) {
    const worst = impossibleGoals[0];
    verdicts.push({
      id: "goals-math",
      domain: "goal",
      severity: totalGoalMonthlyNeed > histNetMean * 1.4 ? "nuclear" : "spicy",
      emoji: "🦄",
      headline: "Tus objetivos de ahorro violan la aritmética básica",
      roast: `Para cumplir tus metas a tiempo necesitas apartar ${fm(totalGoalMonthlyNeed)}/mes, pero tu ahorro neto medio es de ${fm(histNetMean)}/mes (${histNetMean > 0 ? fp(totalGoalMonthlyNeed / histNetMean) : "∞"}). Te toca o ganar más, o negociar con el calendario.`,
      evidence: [
        `necesitas ${fm(totalGoalMonthlyNeed)}/mes`,
        `ahorras ${fm(histNetMean)}/mes`,
        ...(worst ? [`${worst.g.name}: ${fm(worst.needed!)}/mes`] : []),
      ],
      formula: `Σ(restante ÷ meses_hasta_límite) = ${fm(totalGoalMonthlyNeed)}/mes vs media ahorro neto histórico = ${fm(histNetMean)}/mes (n=${priorMonths.length} meses).`,
      href: worst ? `/objetivos/${worst.g.id}` : "/objetivos",
      cta: "Revisar tus fantasías",
    });
  }

  // 10b. GOALS — the sass department
  const goalNet = histNetMean;
  const goalVerdictList: Verdict[] = [];

  if (allGoals.length >= 5) {
    goalVerdictList.push({
      id: "goals-collector",
      domain: "goal",
      severity: "spicy",
      emoji: "🧾",
      headline: `${allGoals.length} objetivos abiertos: coleccionista de sueños con cartera de becario`,
      roast: `Tienes ${allGoals.length} metas activas sumando ${fm(totalGoalTarget)} y llevas ${fm(totalGoalSaved)} (${fp(totalGoalTarget > 0 ? totalGoalSaved / totalGoalTarget : 0)}). Repartir la atención entre ${allGoals.length} sueños es la forma más elegante de no cumplir ninguno.`,
      evidence: [`${allGoals.length} objetivos`, fm(totalGoalTarget), `${fp(totalGoalTarget > 0 ? totalGoalSaved / totalGoalTarget : 0)} completado`],
      formula: `Objetivos activos = ${allGoals.length}. Ahorro agregado = ${fm(totalGoalSaved)} de ${fm(totalGoalTarget)} (${fp(totalGoalTarget > 0 ? totalGoalSaved / totalGoalTarget : 0)}).`,
      href: "/objetivos",
      cta: "Ir a cerrar alguno",
    });
  }

  const calderilla = allGoals.filter((g) => g.targetAmount < 300 && g.savedAmount < g.targetAmount);
  if (calderilla.length > 0) {
    const g = calderilla[0];
    goalVerdictList.push({
      id: "goals-calderilla",
      domain: "goal",
      severity: "petty",
      emoji: "🪙",
      headline: "Pff, esto no es un objetivo, es calderilla. Paga ya, cobarde.",
      roast: `«${g.name}» tiene como meta ${fm(g.targetAmount)}. Eso no es un objetivo, es el cambio que encuentras en el sofá. Ciérralo hoy mismo y deja de darle a tu autoestima una excusa para aplazar.`,
      evidence: [fm(g.targetAmount), `${fp(g.targetAmount > 0 ? g.savedAmount / g.targetAmount : 0)} aportado`, `${fm(Math.max(g.targetAmount - g.savedAmount, 0))} pendiente`],
      formula: `Meta = ${fm(g.targetAmount)} < umbral de «calderilla» (300 €). Pendiente = ${fm(Math.max(g.targetAmount - g.savedAmount, 0))}.`,
      href: `/objetivos/${g.id}`,
      cta: "Pagarlo de una vez",
    });
  }

  const soñador = allGoals
    .map((g) => {
      const rem = Math.max(g.targetAmount - g.savedAmount, 0);
      const mLeft = g.targetDate ? monthsUntil(g.targetDate) : null;
      const needed = mLeft !== null ? rem / Math.max(mLeft, 1) : null;
      return { g, rem, needed };
    })
    .filter((x) => {
      if (x.needed === null) return false;
      // Con ahorro registrado: se compara con el ahorro neto. Sin él, con la
      // mitad del ingreso (también es matemáticamente delirante).
      return goalNet > 0 ? x.needed > goalNet * 1.5 : goalRefIncome > 0 && x.needed > goalRefIncome * 0.5;
    })
    .sort((a, b) => (b.needed ?? 0) - (a.needed ?? 0));

  if (soñador.length > 0) {
    const w = soñador[0];
    const years = w.rem / Math.max(goalNet > 0 ? goalNet : goalRefIncome * 0.1, 1) / 12;
    goalVerdictList.push({
      id: "goals-dreamer",
      domain: "goal",
      severity: "nuclear",
      emoji: "🦄",
      headline: "Menudo soñador: esto no te lo compras ni con la lotería",
      roast: `Para «${w.g.name}» necesitas apartar ${fm(w.needed as number)}/mes, pero tu ahorro neto medio es de ${fm(goalNet)}/mes${goalNet <= 0 ? " (sí: nada, o negativo)" : ""}. O te toca la lotería, o te toca replantearte el plazo. A tu ritmo real son ${years.toFixed(1).replace(".", ",")} años.`,
      evidence: [`${fm(w.needed as number)}/mes necesarios`, `ahorras ${fm(goalNet)}/mes`, `${years.toFixed(1).replace(".", ",")} años a este ritmo`],
      formula: `Necesidad mensual = ${fm(w.rem)} ÷ ${Math.max(monthsUntil(w.g.targetDate ?? ""), 1)} meses = ${fm(w.needed as number)}/mes vs ${goalNet > 0 ? `ahorro neto medio histórico = ${fm(goalNet)}/mes` : `mitad del ingreso de referencia = ${fm(goalRefIncome * 0.5)}/mes`} (n = ${priorMonths.length} meses). Ratio = ${((w.needed as number) / Math.max(goalNet > 0 ? goalNet : goalRefIncome * 0.5, 1)).toFixed(2).replace(".", ",")}×.`,
      href: `/objetivos/${w.g.id}`,
      cta: "Ver el sueño imposible",
    });
  }

  const noDeadline = allGoals.filter((g) => !g.targetDate && g.savedAmount < g.targetAmount);
  if (noDeadline.length > 0) {
    goalVerdictList.push({
      id: "goals-no-deadline",
      domain: "goal",
      severity: "petty",
      emoji: "📅",
      headline: "Objetivo sin fecha. Traducción: nunca.",
      roast: `${noDeadline.length} de tus objetivos no tienen plazo («${noDeadline.map((g) => g.name).slice(0, 2).join("», «")}»). Los sueños sin deadline se llaman deseos, y los deseos no pagan nada.`,
      evidence: [`${noDeadline.length} sin fecha`, fm(sum(noDeadline.map((g) => g.targetAmount - g.savedAmount)))],
      formula: `Objetivos con target_date = NULL: ${noDeadline.length}. Suma pendiente = ${fm(sum(noDeadline.map((g) => Math.max(g.targetAmount - g.savedAmount, 0))))}.`,
      href: "/objetivos",
      cta: "Ponerles fecha",
    });
  }

  const pinterest = allGoals.filter((g) => g.savedAmount / Math.max(g.targetAmount, 1) < 0.05 && g.targetAmount >= 300);
  if (pinterest.length > 0) {
    const g = pinterest[0];
    goalVerdictList.push({
      id: "goals-pinterest",
      domain: "goal",
      severity: "petty",
      emoji: "📌",
      headline: "Al 3%: esto no es un objetivo, es un tablero de Pinterest",
      roast: `«${g.name}» lleva ${fm(g.savedAmount)} de ${fm(g.targetAmount)} (${fp(g.savedAmount / Math.max(g.targetAmount, 1))}). Has puesto la primera piedra y luego te has ido a almorzar.`,
      evidence: [fm(g.savedAmount), `de ${fm(g.targetAmount)}`, fp(g.savedAmount / Math.max(g.targetAmount, 1))],
      formula: `Avance = ${fm(g.savedAmount)} ÷ ${fm(g.targetAmount)} = ${fp(g.savedAmount / Math.max(g.targetAmount, 1))} (< 5% activa la burla).`,
      href: `/objetivos/${g.id}`,
      cta: "Aportar algo, lo que sea",
    });
  }

  const doneGoals = allGoals.filter((g) => g.savedAmount >= g.targetAmount);
  if (doneGoals.length > 0) {
    goalVerdictList.push({
      id: "goals-done",
      domain: "goal",
      severity: "suspicious",
      emoji: "🏆",
      headline: "Objetivo cumplido y ahí se queda, para que todos lo vean",
      roast: `${doneGoals.length} objetivo${doneGoals.length === 1 ? "" : "s"} ya completado${doneGoals.length === 1 ? "" : "s"} (${doneGoals.map((g) => g.name).join(", ")}). O lo mueves a una cuenta real, o es pura decoración para presumir en el Tribunal.`,
      evidence: [`${doneGoals.length} completados`, fm(sum(doneGoals.map((g) => g.savedAmount)))],
      formula: `Objetivos con saved_amount ≥ target_amount = ${doneGoals.length}. Capital inmovilizado en un marcador = ${fm(sum(doneGoals.map((g) => g.savedAmount)))}.`,
      href: "/objetivos",
      cta: "Decidir qué hacer con él",
    });
  }

  for (const v of goalVerdictList) verdicts.push(v);

  // 10c. Emergency fund & income fragility
  const monthlyBurnRef = histExpenseMean > 0 ? histExpenseMean : curExpense;
  const cushionMonths = monthlyBurnRef > 0 ? liquidBalance / monthlyBurnRef : 0;
  if (expenses.length >= 5 && cushionMonths < 1 && monthlyBurnRef > 0) {
    verdicts.push({
      id: "no-cushion",
      domain: "affordability",
      severity: "nuclear",
      emoji: "🪂",
      headline: `Tu colchón de emergencia dura ${cushionMonths.toFixed(1).replace(".", ",")} meses`,
      roast: `Con ${fm(liquidBalance)} líquidos y un gasto medio de ${fm(monthlyBurnRef)}/mes, aguantarías ${cushionMonths.toFixed(1).replace(".", ",")} meses sin ingresos. Una avería del coche y esto se convierte en un drama de tres actos.`,
      evidence: [`${fm(liquidBalance)} líquidos`, `${fm(monthlyBurnRef)}/mes`, `${cushionMonths.toFixed(1).replace(".", ",")} meses`],
      formula: `Colchón = saldo líquido (${fm(liquidBalance)}) ÷ gasto mensual medio (${fm(monthlyBurnRef)}) = ${cushionMonths.toFixed(2).replace(".", ",")} meses (recomendado ≥ 3-6).`,
      href: "/cuentas",
      cta: "Ver dónde tienes el dinero",
    });
  }

  const incomeSources = new Set(incomes.map((t) => t.categoryId ?? -1)).size;
  if (incomes.length >= 3 && incomeSources <= 1) {
    verdicts.push({
      id: "income-single-source",
      domain: "income",
      severity: "spicy",
      emoji: "🥚",
      headline: "Todos tus huevos en la misma nómina",
      roast: `${incomes.length} ingresos registrados y todos vienen de la misma fuente. Eso no es estabilidad, es una sola carta en la mano: el día que falla, falla todo.`,
      evidence: [`${incomes.length} ingresos`, "1 fuente", fm(histIncomeMean)],
      formula: `Fuentes de ingreso distintas = ${incomeSources}. Ingreso medio mensual = ${fm(histIncomeMean)} (n = ${priorMonths.length}).`,
      href: `/transacciones?m=todo&type=income`,
      cta: "Ver tus ingresos",
    });
  }

  // 11. Spending drift (OLS regression slope)
  if (priorMonths.length >= 4 && Math.abs(driftPerMonth) >= 25) {
    if (driftPerMonth > 0) {
      verdicts.push({
        id: "ols-drift-up",
        domain: "spending",
        severity: driftPerMonth >= 80 ? "spicy" : "petty",
        emoji: "📈",
        headline: "Inflación de estilo de vida detectada por mínimos cuadrados",
        roast: `Tu recta de regresión sube ${fm(driftPerMonth)} cada mes. A este ritmo, dentro de un año estarás gastando ${fm(driftPerMonth * 12)} extra al mes para seguir quejándote exactamente igual.`,
        evidence: [`pendiente +${fm(driftPerMonth)}/mes`, `+${fm(driftPerMonth * 12)} en 12m`, `n = ${priorMonths.length}`],
        formula: `Regresión lineal OLS sobre gasto mensual cerrado: β₁ = Σ(x−x̄)(y−ȳ) / Σ(x−x̄)² = +${fm(driftPerMonth)}/mes.`,
        href: "/informes",
        cta: "Ver evolución",
      });
    } else {
      verdicts.push({
        id: "ols-drift-down",
        domain: "spending",
        severity: "suspicious",
        emoji: "📉",
        headline: "Gastas cada mes menos. ¿Todo bien en casa?",
        roast: `Tu pendiente OLS baja ${fm(Math.abs(driftPerMonth))}/mes. Enhorabuena, supongo, aunque en esta app sospechamos profundamente de la gente disciplinada.`,
        evidence: [`pendiente ${fm(driftPerMonth)}/mes`, `n = ${priorMonths.length} meses`],
        formula: `Regresión lineal OLS: β₁ = ${fm(driftPerMonth)}/mes en los últimos ${priorMonths.length} meses.`,
        href: "/informes",
        cta: "Ver evolución",
      });
    }
  }

  // 12. Weekend vs weekday
  if (weekendRatio !== null && expenses.length >= 15 && (weekendRatio >= 1.35 || weekendRatio <= 0.45)) {
    verdicts.push({
      id: "weekend-habit",
      domain: "behavior",
      severity: "petty",
      emoji: weekendRatio >= 1.35 ? "🍻" : "💼",
      headline:
        weekendRatio >= 1.35
          ? `Los fines de semana pierdes el norte (${weekendRatio.toFixed(1).replace(".", ",")}× más gasto)`
          : "Curiosamente, gastas más trabajando que descansando",
      roast:
        weekendRatio >= 1.35
          ? `Promedias ${fm(weekendDailyAvg)}/día en sábado y domingo frente a ${fm(weekdayDailyAvg)}/día entre semana. El viernes a las 18:00 tu cerebro desactiva el córtex prefrontal.`
          : `Promedias ${fm(weekdayDailyAvg)}/día de lunes a viernes frente a ${fm(weekendDailyAvg)}/día el finde (${worstDay ? `tu peor día es el ${worstDay.label.toLowerCase()}` : ""}). O eres un adicto al menú del día o no sales de casa el sábado.`,
      evidence: [
        `finde ${fm(weekendDailyAvg)}/d`,
        `semana ${fm(weekdayDailyAvg)}/d`,
        `ratio ${weekendRatio.toFixed(2)}×`,
      ],
      formula: `(${fm(wkndTotal)} ÷ ${wkndCal} días finde) ÷ (${fm(wkdyTotal)} ÷ ${wkdyCal} días laborables) = ${weekendRatio.toFixed(2)}×.`,
      href: "/juicios#habitos",
      cta: "Ver mapa semanal",
    });
  }

  // 13. Merchant obsession
  if (topMerchant && topMerchant.count >= 6 && topMerchant.count / expenses.length >= 0.08) {
    verdicts.push({
      id: "merchant-obsession",
      domain: "merchant",
      severity: "petty",
      emoji: "💍",
      headline: `Cásate con ${topMerchant.name} de una vez`,
      roast: `Les has pasado la tarjeta ${topMerchant.count} veces (${fp(topMerchant.count / expenses.length)} de todos tus gastos), dejándote ${fm(topMerchant.total)}. Deberían ponerle tu nombre a un pasillo.`,
      evidence: [`${topMerchant.count} visitas`, fm(topMerchant.total), `media ${fm(topMerchant.total / topMerchant.count)}`],
      formula: `${topMerchant.count} cargos ÷ ${expenses.length} gastos totales = ${fp(topMerchant.count / expenses.length)}; importe acumulado = ${fm(topMerchant.total)} (${fp(topMerchant.share)}).`,
      href: `/transacciones?q=${encodeURIComponent(topMerchant.name)}&m=todo`,
      cta: `Ver tus ${topMerchant.count} visitas`,
    });
  }

  // 14. Micro-expenses ("gastos hormiga")
  if (microList.length >= 10 && microList.length / expenses.length >= 0.2) {
    verdicts.push({
      id: "micro-expenses",
      domain: "behavior",
      severity: "petty",
      emoji: "🐜",
      headline: `Muerte por ${microList.length} picaduras de hormiga`,
      roast: `El ${fp(microList.length / expenses.length)} de tus gastos son «solo un caprichito» de ≤${fm(microThreshold)}, pero juntos suman ${fm(microTotal)}. El «no es nada» te ha salido por una pasta.`,
      evidence: [`${microList.length} tickets ≤${microThreshold} €`, fm(microTotal), `${fp(microShare)} del total`],
      formula: `Suma de gastos con importe ≤ ${fm(microThreshold)}: n=${microList.length} (${fp(microList.length / expenses.length)} de los tickets), total=${fm(microTotal)}.`,
      href: "/transacciones?m=todo&type=expense",
      cta: "Revisar hormigas",
    });
  }

  // 15. Psychological pricing (.99 / .95 / .90)
  if (psychList.length >= 6 && psychPriceShare >= 0.14) {
    verdicts.push({
      id: "psych-pricing",
      domain: "behavior",
      severity: "petty",
      emoji: "🎯",
      headline: "El truco del «,99» se inventó pensando en ti",
      roast: `El ${fp(psychPriceShare)} de tus gastos acaban en ,99, ,95 o ,90 (${psychList.length} tickets). Te quitan un céntimo y tu cerebro se cree que está robando al sistema.`,
      evidence: [`${psychList.length} tickets`, fp(psychPriceShare), "esperado por azar: 3%"],
      formula: `Observado: ${psychList.length}/${expenses.length} = ${fp(psychPriceShare)} vs distribución uniforme de céntimos = 3/100 (3,0%).`,
      href: "/juicios#habitos",
    });
  }

  // 16. Benford's Law χ² goodness of fit
  if (benford.n >= 25 && benford.suspicious) {
    verdicts.push({
      id: "benford-fail",
      domain: "benford",
      severity: benford.chiSquare > 25 ? "spicy" : "suspicious",
      emoji: "🕵️",
      headline: "Hacienda tiene preguntas: suspendes la Ley de Benford",
      roast: `Tu primer dígito arroja χ² = ${benford.chiSquare.toFixed(1).replace(".", ",")} (valor crítico α=0,05 es 15,5). O tienes una obsesión malsana con los alquileres y suscripciones fijas, o estás redondeando tus gastos para dormir mejor.`,
      evidence: [`χ² = ${benford.chiSquare.toFixed(1)}`, "crítico 15,51 (df=8)", `n = ${benford.n}`],
      formula: `Test χ² = Σ(O_d − E_d)² / E_d donde E_d = n·log₁₀(1 + 1/d) para d ∈ {1..9}. Resultado = ${benford.chiSquare.toFixed(2)} > 15,507 (p < 0,05).`,
      href: "/juicios#benford",
      cta: "Ver gráfica Benford",
    });
  }

  // 17. Payday splash
  if (paydaySplashRatio !== null && paydaySplashRatio >= 2.2) {
    verdicts.push({
      id: "payday-splash",
      domain: "behavior",
      severity: "spicy",
      emoji: "💸",
      headline: `Cobras y en 72 horas te conviertes en un jeque (${paydaySplashRatio.toFixed(1).replace(".", ",")}×)`,
      roast: `En los 3 días posteriores a cobrar gastas ${paydaySplashRatio.toFixed(1).replace(".", ",")} veces más al día que el resto del mes (${fm(paydaySpend / paydayDays)}/d vs ${fm(otherSpend / otherDays)}/d). Vale que el alquiler ayuda, pero tampoco disimulas.`,
      evidence: [`${paydaySplashRatio.toFixed(1)}× tras cobrar`, `${fm(paydaySpend / paydayDays)}/día`, `resto ${fm(otherSpend / otherDays)}/día`],
      formula: `Gasto medio diario [0..+2d tras ingreso grande] = ${fm(paydaySpend / paydayDays)} (${paydayDays}d) ÷ resto del periodo = ${fm(otherSpend / otherDays)} (${otherDays}d).`,
      href: "/informes",
    });
  }

  // 18. High volatility (CV)
  if (priorMonths.length >= 3 && histExpenseCv >= 0.25) {
    verdicts.push({
      id: "high-cv",
      domain: "spending",
      severity: "petty",
      emoji: "🎢",
      headline: "Tus gastos tienen más volatilidad que una memecoin",
      roast: `Coeficiente de variación mensual del ${fp(histExpenseCv)} (μ=${fm(histExpenseMean)}, σ=${fm(histExpenseStd)}). Planificar contigo es como predecir el tiempo lanzando una chancla.`,
      evidence: [`CV = ${fp(histExpenseCv)}`, `σ = ${fm(histExpenseStd)}`, `Gini tickets ${tGini.toFixed(2)}`],
      formula: `CV = s / x̄ = ${fm(histExpenseStd)} ÷ ${fm(histExpenseMean)} = ${fp(histExpenseCv)} (n = ${priorMonths.length} meses).`,
      href: "/informes",
    });
  }

  verdicts.sort((a, b) => SEVERITY_WEIGHT[a.severity] - SEVERITY_WEIGHT[b.severity]);

  /* -------------------------- overall sass score --------------------------- */
  const rawScore =
    verdicts.reduce((acc, v) => {
      if (v.severity === "nuclear") return acc + 22;
      if (v.severity === "spicy") return acc + 13;
      if (v.severity === "petty") return acc + 7;
      return acc + 5;
    }, 14) +
    (creditDebt > 0 ? 6 : 0) +
    (blownBudgets.length * 5);
  const sassScore = allTx.length === 0 ? 42 : clamp(Math.round(rawScore), 12, 99);

  const archetype = pickArchetype({
    empty: allTx.length === 0,
    hasTrips: trips.length > 0,
    overComplex,
    isHighSpender: verdicts.some((v) => v.id === "spending-high" || v.id === "affordability-big-ticket" || v.id === "affordability-month-burn"),
    isSaver: verdicts.some((v) => v.id === "spending-low" || v.id === "savings-suspicious"),
    hasMicro: verdicts.some((v) => v.id === "micro-expenses"),
    hasBenford: benford.suspicious,
    sassScore,
  });

  /* --------------------------- contextual quips ---------------------------- */
  const budgetTotal = sum(monthBudgets.map((b) => b.amount));
  const budgetSpent = sum(monthBudgets.map((b) => b.spent));

  const quips = {
    hero:
      allTx.length === 0
        ? "Sin datos que juzgar. Por ahora te libras."
        : netWorth < 0
          ? `Patrimonio en negativo (${fm(netWorth)}). Eso se llama «empezar en modo difícil».`
          : overComplex
            ? `Tu nivel económico no justifica ${activeAccounts.length} cuentas (${fm(netWorthPerAccount)}/cuenta).`
            : curNet < 0
              ? `Este mes vas ${fm(-curNet)} por debajo. No puedes permitirte eso.`
              : `Runway líquido: ${runwayMonths ? runwayMonths.toFixed(1).replace(".", ",") + " meses" : "indefinido"} sin cobrar.`,
    savingsRate:
      curIncome === 0
        ? "Sin ingresos este mes. El ahorro infinito no existe."
        : savingsRate < 0
          ? "No puedes permitirte ese ritmo."
          : savingsRate < 0.1
            ? "Un imprevisto del dentista y te hundes."
            : savingsRate >= 0.3
              ? "¿Ahorrando tanto? ¿A quién quieres impresionar?"
              : "Correcto. Sospechosamente correcto.",
    budget:
      monthBudgets.length === 0
        ? "0 límites. Qué cómodo no poder suspender."
        : blownBudgets.length > 0
          ? `${blownBudgets.length} reventado${blownBudgets.length === 1 ? "" : "s"}. Papel mojado.`
          : budgetTotal > 0 && budgetSpent / budgetTotal > 0.8
            ? "Rozando el larguero con los dientes."
            : "Por ahora aguantas. Ya veremos el sábado.",
    movements:
      monthExpenses.length === 0
        ? "Ni un gasto este mes. Sospechoso."
        : `${monthOutliers.length > 0 ? `${monthOutliers.length} outlier${monthOutliers.length === 1 ? "" : "s"} Tukey. ` : ""}Mediana por ticket: ${fm(fences.med)}.`,
    dailyPace:
      elapsed === 0
        ? "Mes futuro. Deja de inventarte problemas."
        : activeDelta !== null && activeDelta > 0.12
          ? `Tío Gilito: +${fp(activeDelta)} vs tu ritmo habitual.`
          : activeDelta !== null && activeDelta < -0.1
            ? `${fp(activeDelta)} bajo tu media. ¿Faltan tickets?`
            : `Clavando tu media histórica (${fm(activeBase)}).`,
    accounts: overComplex
      ? `Tu nivel económico no justifica ${activeAccounts.length} cuentas (${fm(netWorthPerAccount)}/cuenta).`
      : idleCheckingCostYear >= 90
        ? `Regalas ~${fm(idleCheckingCostYear)}/año en cuenta corriente al 0%.`
        : `${activeAccounts.length} cuenta${activeAccounts.length === 1 ? "" : "s"} · media ${fm(netWorthPerAccount)}/cuenta.`,
    goals:
      allGoals.length === 0
        ? "Sin objetivos. Ahorrar «por si acaso» es un mito."
        : totalGoalMonthlyNeed > histNetMean && histNetMean > 0
          ? `Pides ${fm(totalGoalMonthlyNeed)}/mes ahorrando ${fm(histNetMean)}/mes. Optimismo nivel Nobel.`
          : `${fp(totalGoalTarget > 0 ? totalGoalSaved / totalGoalTarget : 0)} completado. No te lo fundas antes.`,
    recurring: "Tu dinero saliendo solo mientras duermes.",
    categories:
      hhi >= 2800 && topCategory
        ? `HHI ${formatNumber(hhi, locale)} · monopolio de ${topCategory.name} (${fp(topCategory.share)}).`
        : `Entropía ${entropy.toFixed(2)} · dispersión ${entropy > 0.8 ? "caótica" : "moderada"}.`,
    reports: `Gini por ticket: ${tGini.toFixed(2)} · CV mensual: ${fp(histExpenseCv)} · ${outliers.length} outliers.`,
    transactions:
      trips.length > 0
        ? `${trips.length} cargo${trips.length === 1 ? "" : "s"} fuera de ${homeName} · ${outliers.length} outliers Tukey.`
        : `Valla Tukey: ${fm(fences.upper)} · ${outliers.length} ticket${outliers.length === 1 ? "" : "s"} sospechosos.`,
  };

  return {
    month,
    currency,
    locale,
    sassScore,
    archetype,
    sample: {
      totalTx: allTx.length,
      expenseCount: expenses.length,
      incomeCount: incomes.length,
      transferCount: transfers.length,
      historicalMonths: priorMonths.length,
      elapsedDays: elapsed,
      daysInMonth: daysTotal,
      isPartialMonth,
    },
    balances: {
      netWorth,
      liquidBalance,
      creditDebt,
      investmentBalance,
      cashBalance,
      checkingBalance,
      activeAccounts: activeAccounts.length,
      archivedAccounts: archivedAccounts.length,
      netWorthPerAccount,
      microAccounts,
      dormantAccounts,
      idleCheckingCostYear,
    },
    monthly: {
      income: curIncome,
      expense: curExpense,
      net: curNet,
      savingsRate,
      histExpenseMean,
      histExpenseStd,
      histExpenseMedian,
      histExpenseCv,
      histIncomeMean,
      histNetMean,
      expenseZ,
      expenseDeltaPct,
      projectedExpense,
      projectedZ,
      projectedDeltaPct,
      mtdPriorMean,
      mtdPriorStd,
      mtdPriorCount: mtdPriorValues.length,
      mtdZ,
      mtdDeltaPct,
      driftPerMonth,
      burnRatio,
      runwayMonths,
      priorMonths,
    },
    tickets: {
      n: expenses.length,
      sorted: sortedTickets,
      mean: tMean,
      std: tStd,
      median: fences.med,
      mad: tMad,
      q1: fences.q1,
      q3: fences.q3,
      iqr: fences.iqr,
      p90: fences.p90,
      p95: fences.p95,
      upperFence: fences.upper,
      extremeFence: fences.extremeUpper,
      max: sortedTickets[sortedTickets.length - 1] ?? 0,
      min: sortedTickets[0] ?? 0,
      gini: tGini,
      outliers,
      monthOutliers,
    },
    geo: {
      homeName,
      homeSource,
      homeLat,
      homeLon,
      homeShare,
      locatedExpenseCount: physicalExpenses.length,
      radiusKm: zone.radiusKm,
      radiusBasis: zone.radiusBasis,
      radiusP80Km,
      p50Km: zone.p50Km,
      p80Km: zone.p80Km,
      p95Km: zone.p95Km,
      insideCount: zone.insideCount,
      insideShare: zone.insideShare,
      explanation: zone.explanation,
      secondHomes: zone.secondHomes,
      tripClusters: zone.trips,
      trips,
      monthTrips,
      totalAwaySpend,
      awayShare,
      monthAwaySpend,
      farthestTrip,
      uniquePlaces: placeCounts.size,
    },
    concentration: {
      hhi,
      entropy,
      topCategory,
      categories: catBaselines,
      topMerchant,
    },
    habits: {
      weekdays,
      worstDay,
      weekendDailyAvg,
      weekdayDailyAvg,
      weekendRatio,
      microCount: microList.length,
      microTotal,
      microShare,
      microThreshold,
      psychPriceCount: psychList.length,
      psychPriceShare,
      roundPriceCount: roundList.length,
      roundPriceShare,
      paydaySplashRatio,
      benford,
    },
    verdicts,
    voice: {
      name: "La Contable",
      tagline: "Pestañas postizas, chasquidos de dedos y cero piedad contable.",
      intro: [
        "Mira que me pides perfilado intensivo y luego lloras cuando te lo doy.",
        "He traído las pestañas postizas y la calculadora. Las dos en serio.",
        "No estoy siendo mala: estoy siendo estadísticamente certera, que es peor.",
        "Respira hondo, cariño. Esto duele porque es verdad.",
      ],
      outro: "Y ahora, si me disculpas, voy a seguir auditando con la mirada por encima de las gafas.",
      snap: "👏",
    },
    quips,
    txTags,
  };
}

function pickArchetype(flags: {
  empty: boolean;
  hasTrips: boolean;
  overComplex: boolean;
  isHighSpender: boolean;
  isSaver: boolean;
  hasMicro: boolean;
  hasBenford: boolean;
  sassScore: number;
}) {
  if (flags.empty) {
    return {
      emoji: "🦗",
      title: "Fantasma fiscal sin historial",
      subtitle: "Cero datos, cero pruebas, cien por cien sospechoso.",
      badge: "SIN MUESTRA",
    };
  }
  if (flags.hasTrips && flags.overComplex) {
    return {
      emoji: "🧳",
      title: "Nómada VIP con estructura de holding ficticio",
      subtitle: "Muchas cuentas, poco saldo por cuenta y demasiados sellos en el pasaporte.",
      badge: "ALTO RIESGO DE POSTUREO",
    };
  }
  if (flags.isHighSpender && flags.hasTrips) {
    return {
      emoji: "🎩",
      title: "Tío Gilito en Ryanair",
      subtitle: "Gastas por encima de tu media y encima lejos de tu código postal.",
      badge: "DESPILFARRO GEOGRÁFICO",
    };
  }
  if (flags.overComplex) {
    return {
      emoji: "🏦",
      title: "CEO de un imperio de cuatro cifras",
      subtitle: "Más IBANs que razones matemáticas para tenerlos.",
      badge: "SOBREINGENIERÍA BANCARIA",
    };
  }
  if (flags.isHighSpender) {
    return {
      emoji: "🔥",
      title: "Mecenas involuntario de la economía local",
      subtitle: "Los comercios brindan cuando te oyen acercarte con el contactless.",
      badge: "DERROCHE ACTIVO",
    };
  }
  if (flags.isSaver && flags.hasBenford) {
    return {
      emoji: "🕵️",
      title: "Monje franciscano con contabilidad creativa",
      subtitle: "Ahorras sospechosamente bien y tus primeros dígitos desafían a Benford.",
      badge: "AUDITORÍA PENDIENTE",
    };
  }
  if (flags.isSaver) {
    return {
      emoji: "🧊",
      title: "Ahorrador sospechosamente ejemplar",
      subtitle: "Gastas menos de lo normal. Aquí no nos fiamos de la gente tan prudente.",
      badge: "TACAÑERÍA OBSERVADA",
    };
  }
  if (flags.hasMicro) {
    return {
      emoji: "🐜",
      title: "Coleccionista de tickets irrelevantes",
      subtitle: "No te arruina un yate; te arruinan 40 cafés y tres suscripciones.",
      badge: "HEMORRAGIA HORMIGA",
    };
  }
  return {
    emoji: "📊",
    title: flags.sassScore >= 60 ? "Anomalía estadística ambulante" : "Ciudadano inquietantemente predecible",
    subtitle: "Tus desviaciones estándar hablan más alto que tus excusas.",
    badge: "BAJO VIGILANCIA",
  };
}

/* ------------------------- per-entity roast builders ----------------------- */

export type TransactionForensics = {
  percentile: number | null;
  globalZ: number | null;
  globalModZ: number | null;
  categoryModZ: number | null;
  categoryMedian: number | null;
  shareOfLiquid: number | null;
  shareOfIncome: number | null;
  distanceKm: number | null;
  isAway: boolean;
  isTukeyOutlier: boolean;
  verdicts: Verdict[];
};

export function roastTransaction(tx: TransactionRow, profile: FinancialProfile): TransactionForensics {
  const fm = (v: number) => formatMoney(v, profile.currency, profile.locale);
  const fp = (v: number) => formatPercent(v, profile.locale);
  const verdicts: Verdict[] = [];

  if (tx.type === "transfer") {
    const isMicro = tx.amount <= 25;
    verdicts.push({
      id: `tx-transfer-${tx.id}`,
      domain: "transaction",
      severity: isMicro ? "petty" : "suspicious",
      emoji: "🔁",
      headline: isMicro
        ? "Mover calderilla entre tus cuentas no te hace más rico"
        : "Malabarismo financiero aprobado (con cara de sospecha)",
      roast: isMicro
        ? `Has transferido ${fm(tx.amount)} de ${tx.accountName} a ${tx.transferAccountName ?? "otra cuenta"}. El patrimonio neto cambió exactamente 0,00 €.`
        : `Has movido ${fm(tx.amount)} de ${tx.accountName} a ${tx.transferAccountName ?? "otra cuenta"}. Neto = 0,00 €, pero al menos da sensación de control.`,
      evidence: ["Δ patrimonio = 0 €", fm(tx.amount)],
      formula: `(${tx.accountName} − ${fm(tx.amount)}) + (${tx.transferAccountName ?? "destino"} + ${fm(tx.amount)}) = 0.`,
    });
    return {
      percentile: null,
      globalZ: null,
      globalModZ: null,
      categoryModZ: null,
      categoryMedian: null,
      shareOfLiquid: null,
      shareOfIncome: null,
      distanceKm: null,
      isAway: false,
      isTukeyOutlier: false,
      verdicts,
    };
  }

  if (tx.type === "income") {
    const share = profile.monthly.histIncomeMean > 0 ? tx.amount / profile.monthly.histIncomeMean : null;
    verdicts.push({
      id: `tx-inc-${tx.id}`,
      domain: "income",
      severity: "suspicious",
      emoji: "💰",
      headline: share && share >= 1.2 ? "Vaya, alguien cobró bien. No te lo fundas antes del domingo." : "Dinero entrando. Qué fenómeno tan efímero.",
      roast: `Han entrado ${fm(tx.amount)} en ${tx.accountName}. A tu ritmo medio histórico (${fm(profile.monthly.histExpenseMean || profile.monthly.expense)}/mes), esto te da exactamente ${(profile.monthly.histExpenseMean > 0 ? (tx.amount / profile.monthly.histExpenseMean) * 30 : 30).toFixed(0)} días de supervivencia.`,
      evidence: [fm(tx.amount), ...(share ? [`${fp(share)} de tu mes típico`] : [])],
      formula:
        profile.monthly.histExpenseMean > 0
          ? `${fm(tx.amount)} ÷ (${fm(profile.monthly.histExpenseMean)} / 30 días) = ${((tx.amount / profile.monthly.histExpenseMean) * 30).toFixed(1)} días de gasto.`
          : "Sin base histórica de gastos para estimar cuánto te va a durar.",
    });
    return {
      percentile: null,
      globalZ: null,
      globalModZ: null,
      categoryModZ: null,
      categoryMedian: null,
      shareOfLiquid: null,
      shareOfIncome: share,
      distanceKm: null,
      isAway: false,
      isTukeyOutlier: false,
      verdicts,
    };
  }

  // Expense forensics
  const percentile = profile.tickets.n >= 2 ? percentileRank(profile.tickets.sorted, tx.amount) : null;
  const globalZ = profile.tickets.n >= 3 ? zScore(tx.amount, profile.tickets.mean, profile.tickets.std) : null;
  const globalModZ = profile.tickets.n >= 3 ? modifiedZScore(tx.amount, profile.tickets.median, profile.tickets.mad) : null;
  const cat = tx.categoryId ? profile.concentration.categories.find((c) => c.id === tx.categoryId) : null;
  const categoryModZ = cat && cat.ticketCount >= 3 ? modifiedZScore(tx.amount, cat.ticketMedian, cat.ticketMad) : null;
  const refIncome = profile.monthly.income > 0 ? profile.monthly.income : profile.monthly.histIncomeMean;
  const shareOfLiquid = profile.balances.liquidBalance > 0 ? tx.amount / profile.balances.liquidBalance : null;
  const shareOfIncome = refIncome > 0 ? tx.amount / refIncome : null;
  const isTukeyOutlier = profile.tickets.n >= 4 && tx.amount > profile.tickets.upperFence;

  let distanceKm: number | null = null;
  let isAway = false;
  if (tx.location && !isOnlinePlace(tx.location) && profile.geo.homeName) {
    const c = coordsOf(tx);
    if (c && profile.geo.homeLat !== null && profile.geo.homeLon !== null) {
      distanceKm = Math.round(haversineKm(profile.geo.homeLat, profile.geo.homeLon, c.lat, c.lon));
    }
    const diffCity = normalizePlaceKey(tx.location) !== normalizePlaceKey(profile.geo.homeName);
    isAway = diffCity && (distanceKm === null || distanceKm > 80);
  }

  if (isAway) {
    verdicts.push({
      id: `tx-geo-${tx.id}`,
      domain: "geo",
      severity: "nuclear",
      emoji: "✈️",
      headline: "¿Cómo coño te pudiste permitir este viaje?",
      roast: `Apuntado en ${tx.location}${distanceKm !== null ? `, a ${formatKm(distanceKm, profile.locale)} de tu hábitat natural (${profile.geo.homeName})` : `, lejos de ${profile.geo.homeName}`}. Muy bonito el álbum de fotos, ahora explícale esto a tu tasa de ahorro.`,
      evidence: [
        tx.location!,
        ...(distanceKm !== null ? [formatKm(distanceKm, profile.locale)] : []),
        `base: ${profile.geo.homeName}`,
      ],
      formula:
        distanceKm !== null && profile.geo.homeLat !== null && profile.geo.homeLon !== null
          ? `Haversine desde (${profile.geo.homeLat.toFixed(2)}°, ${profile.geo.homeLon.toFixed(2)}°) hasta ${tx.location} = ${distanceKm} km (> 80 km).`
          : `Ciudad «${tx.location}» ≠ ciudad modal «${profile.geo.homeName}».`,
    });
  }

  if ((shareOfLiquid !== null && shareOfLiquid >= 0.12) || (shareOfIncome !== null && shareOfIncome >= 0.25)) {
    verdicts.push({
      id: `tx-aff-${tx.id}`,
      domain: "affordability",
      severity: "nuclear",
      emoji: "🚨",
      headline: "No puedes permitirte eso",
      roast: `Este único cargo se come ${shareOfIncome !== null ? `el ${fp(shareOfIncome)} de tu ingreso mensual` : ""}${shareOfIncome !== null && shareOfLiquid !== null ? " y " : ""}${shareOfLiquid !== null ? `el ${fp(shareOfLiquid)} de todo tu saldo líquido` : ""}. Duele hasta en la base de datos.`,
      evidence: [
        ...(shareOfIncome !== null ? [`${fp(shareOfIncome)} ingreso`] : []),
        ...(shareOfLiquid !== null ? [`${fp(shareOfLiquid)} liquidez`] : []),
      ],
      formula: `${fm(tx.amount)} ÷ liquidez (${fm(profile.balances.liquidBalance)}) = ${shareOfLiquid !== null ? fp(shareOfLiquid) : "n/a"}; ÷ ingreso (${fm(refIncome)}) = ${shareOfIncome !== null ? fp(shareOfIncome) : "n/a"}.`,
    });
  }

  if (isTukeyOutlier || (globalZ !== null && globalZ >= 1.5)) {
    verdicts.push({
      id: `tx-out-${tx.id}`,
      domain: "transaction",
      severity: tx.amount > profile.tickets.extremeFence ? "nuclear" : "spicy",
      emoji: "🎩",
      headline: "Oh vaya, perdone usted, Tío Gilito",
      roast: `Por encima de tu valla superior de Tukey (${fm(profile.tickets.upperFence)}) y en el percentil P${Math.round(percentile ?? 99)} de toda tu historia (${profile.tickets.median > 0 ? (tx.amount / profile.tickets.median).toFixed(1).replace(".", ",") + "× tu mediana" : ""}).`,
      evidence: [`z = ${fmtZ(globalZ)}`, `M = ${fmtZ(globalModZ)}`, `P${Math.round(percentile ?? 99)}`],
      formula: `(${fm(tx.amount)} − ${fm(profile.tickets.mean)}) ÷ ${fm(profile.tickets.std)} = ${fmtZ(globalZ)}. Valla Tukey Q3+1,5·IQR = ${fm(profile.tickets.upperFence)}.`,
    });
  } else if (cat && categoryModZ !== null && categoryModZ >= 2.5 && tx.amount > cat.ticketQ3) {
    verdicts.push({
      id: `tx-cat-out-${tx.id}`,
      domain: "category",
      severity: "spicy",
      emoji: cat.icon,
      headline: `Te has venido arriba en ${cat.name}`,
      roast: `Tu ticket mediano en ${cat.name} es ${fm(cat.ticketMedian)} y hoy te has soltado con ${fm(tx.amount)} (${(cat.ticketMedian > 0 ? tx.amount / cat.ticketMedian : 1).toFixed(1).replace(".", ",")}× lo normal).`,
      evidence: [`M = ${fmtZ(categoryModZ)}`, `mediana ${fm(cat.ticketMedian)}`],
      formula: `z-modificado en ${cat.name} = 0,6745 × (${fm(tx.amount)} − ${fm(cat.ticketMedian)}) ÷ MAD(${fm(cat.ticketMad)}) = ${fmtZ(categoryModZ)}.`,
    });
  } else if (tx.amount <= 5) {
    verdicts.push({
      id: `tx-tiny-${tx.id}`,
      domain: "behavior",
      severity: "petty",
      emoji: "🐜",
      headline: "Microgasto auditado con rigor de banco central",
      roast: `Has quemado electricidad y criptografía Argon2id de 1 GiB para dejar constancia histórica de ${fm(tx.amount)}. Respeto el TOC.`,
      evidence: [fm(tx.amount), `P${Math.round(percentile ?? 5)}`],
      formula: `${fm(tx.amount)} ≤ ${fm(5)} (percentil P${Math.round(percentile ?? 5)} de n=${profile.tickets.n} gastos).`,
    });
  }

  const cents = Math.round((tx.amount % 1) * 100);
  if (cents === 99 || cents === 95 || cents === 90) {
    verdicts.push({
      id: `tx-cents-${tx.id}`,
      domain: "behavior",
      severity: "petty",
      emoji: "🎯",
      headline: `Caíste en el «,${cents}»`,
      roast: `Costaba ${fm(Math.ceil(tx.amount))}, pero le quitaron ${100 - cents} céntimo${100 - cents === 1 ? "" : "s"} y te pareció ganga.`,
      evidence: [`,${cents}`, `ahorro ficticio: 0,0${100 - cents} €`.replace("0,010", "0,10")],
      formula: `Parte decimal = ,${cents} (precio psicológico clásico).`,
    });
  }

  if (verdicts.length === 0) {
    verdicts.push({
      id: `tx-boring-${tx.id}`,
      domain: "transaction",
      severity: "suspicious",
      emoji: "😐",
      headline: "Inquietantemente normal",
      roast: `Percentil P${Math.round(percentile ?? 50)} (${fmtZ(globalZ)}). Ni tan caro como para llamarte Tío Gilito ni tan barato como para reírme. Qué decepción estadística.`,
      evidence: [
        ...(percentile !== null ? [`P${Math.round(percentile)}`] : []),
        ...(globalZ !== null ? [fmtZ(globalZ)] : []),
        `mediana ${fm(profile.tickets.median)}`,
      ],
      formula: `Dentro del rango intercuartílico [${fm(profile.tickets.q1)} – ${fm(profile.tickets.q3)}] (n=${profile.tickets.n}).`,
    });
  }

  return {
    percentile,
    globalZ,
    globalModZ,
    categoryModZ,
    categoryMedian: cat?.ticketMedian ?? null,
    shareOfLiquid,
    shareOfIncome,
    distanceKm,
    isAway,
    isTukeyOutlier,
    verdicts,
  };
}

export function roastAccount(account: AccountWithBalance, profile: FinancialProfile): {
  emoji: string;
  text: string;
  severity: Severity;
} {
  const fm = (v: number) => formatMoney(v, profile.currency, profile.locale);
  const fp = (v: number) => formatPercent(v, profile.locale);
  const absTotal = Math.max(profile.balances.netWorth, 1);
  const share = account.balance / absTotal;

  if (account.archived) {
    return { emoji: "🪦", severity: "petty", text: "Cementerio bancario. ¿La archivas para fingir que ese pasado no existió?" };
  }
  if (account.balance < 0) {
    return {
      emoji: "💳",
      severity: "nuclear",
      text: `Números rojos (${fm(account.balance)}). Estás financiando tu presente con el sueldo de tu yo del futuro.`,
    };
  }
  if (account.movements === 0 && account.balance === 0) {
    return { emoji: "🕸️", severity: "petty", text: "0 € y 0 movimientos. Pura decoración para sentirte adulto." };
  }
  if (account.type === "checking" && account.balance > 4000) {
    const lost = (account.balance - 3000) * 0.03;
    return {
      emoji: "🦥",
      severity: "petty",
      text: `El banco adora tus ${fm(account.balance)} al 0% (~${fm(lost)}/año regalados).`,
    };
  }
  if (account.type === "investment" && account.balance < 1000) {
    return { emoji: "📉", severity: "petty", text: `Broker con ${fm(account.balance)}. El Lobo de Wall Street duerme tranquilo.` };
  }
  if (account.type === "cash" && account.balance > 500) {
    return { emoji: "🕶️", severity: "suspicious", text: `${fm(account.balance)} en billetes. Muy discreto todo, don Vito.` };
  }
  if (account.balance < 250 && profile.balances.activeAccounts >= 3) {
    return { emoji: "🧩", severity: "spicy", text: `Solo ${fm(account.balance)} aquí: complejidad innecesaria.` };
  }
  if (share >= 0.7 && profile.balances.activeAccounts >= 2) {
    return { emoji: "🏋️", severity: "suspicious", text: `Carga con el ${fp(share)} de tu patrimonio. Las demás están de adorno.` };
  }
  return { emoji: "🧐", severity: "suspicious", text: `${account.movements} movs. · ${share > 0 ? fp(share) + " de tu neto." : "bajo vigilancia."}` };
}

export function roastBudget(budget: BudgetWithSpending, profile: FinancialProfile): {
  emoji: string;
  text: string;
  severity: Severity;
} {
  const fm = (v: number) => formatMoney(v, profile.currency, profile.locale);
  const ratio = budget.amount > 0 ? budget.spent / budget.amount : 0;
  const baseline = profile.concentration.categories.find((c) => c.id === budget.categoryId);

  if (ratio > 1.25) {
    return { emoji: "💀", severity: "nuclear", text: `Desintegrado (+${fm(budget.spent - budget.amount)}). No puedes permitirte eso.` };
  }
  if (ratio > 1) {
    return { emoji: "💥", severity: "spicy", text: `Límite superado por ${fm(budget.spent - budget.amount)}. Era una sugerencia, ¿verdad?` };
  }
  if (ratio >= 0.85) {
    return { emoji: "😬", severity: "spicy", text: `Te quedan ${fm(budget.amount - budget.spent)}. Ni respires cerca de una tienda.` };
  }
  if (baseline && baseline.histMean > 0 && budget.amount < baseline.histMean * 0.65) {
    return { emoji: "🤡", severity: "petty", text: `Pones ${fm(budget.amount)} cuando tu media es ${fm(baseline.histMean)}. Admiro tu fe.` };
  }
  if (baseline && baseline.histMean > 0 && budget.amount > baseline.histMean * 1.6) {
    return { emoji: "🎭", severity: "suspicious", text: `Límite inflado (${fm(budget.amount)} vs media ${fm(baseline.histMean)}). Así aprueba cualquiera.` };
  }
  if (!profile.sample.isPartialMonth && ratio < 0.25) {
    return { emoji: "🧐", severity: "suspicious", text: "¿Ahorrando? ¿A quién quieres impresionar?" };
  }
  return { emoji: "👀", severity: "suspicious", text: "Bajo control. De momento." };
}

/** Deterministic variant picker so the same goal always gets the same shade. */
function pick<T>(seed: number, options: T[]): T {
  return options[Math.abs(seed) % options.length];
}

export function roastGoal(goal: GoalView, profile: FinancialProfile): {
  emoji: string;
  text: string;
  severity: Severity;
} {
  const fm = (v: number) => formatMoney(v, profile.currency, profile.locale);
  const fp = (v: number) => formatPercent(v, profile.locale);
  const ratio = goal.targetAmount > 0 ? goal.savedAmount / goal.targetAmount : 0;
  const rem = Math.max(goal.targetAmount - goal.savedAmount, 0);
  const mLeft = goal.targetDate ? monthsUntil(goal.targetDate) : null;
  const needed = mLeft !== null ? rem / Math.max(mLeft, 1) : null;
  const net = profile.monthly.histNetMean;
  const restaurantSpend =
    profile.concentration.categories.find((c) => /restaurante|food|comida/i.test(c.name))?.currentMonth ?? 0;

  // 1. Ya cumplido → presumir
  if (ratio >= 1) {
    return {
      emoji: "🏆",
      severity: "suspicious",
      text: pick(goal.id, [
        "Ya lo tienes. ¿Lo dejas aquí para presumir o te lo fundes el viernes?",
        "Objetivo completado. Ahora viene lo difícil: no gastártelo en dos tardes.",
        "Hecho. Guárdalo antes de que tu yo del sábado se entere.",
      ]),
    };
  }

  // 2. Calderilla
  if (goal.targetAmount < 300) {
    return {
      emoji: "🪙",
      severity: "petty",
      text: pick(goal.id, [
        `Pff, ${fm(goal.targetAmount)} no es un objetivo, es calderilla. Paga ya, cobarde.`,
        `¿${fm(goal.targetAmount)}? Eso no es una meta, es el cambio de la compra. Ciérralo hoy mismo.`,
        `Un objetivo de ${fm(goal.targetAmount)} es un capricho con delirios de grandeza.`,
      ]),
    };
  }
  if (goal.targetAmount < 1000) {
    return {
      emoji: "🪙",
      severity: "petty",
      text: pick(goal.id, [
        `${fm(goal.targetAmount)}: calderilla con aspiraciones. Esto se paga con un mes de no pedir postre.`,
        `Menudo objetivo: ${fm(goal.targetAmount)}. Hasta tu tarjeta de crédito se ríe.`,
      ]),
    };
  }

  // 3. Soñador: aritmética imposible (si no hay ahorro registrado, se compara
  //    con la mitad del ingreso medio: también es irreal)
  if (needed !== null && net <= 0 && goalRefIncome > 0 && needed > goalRefIncome * 0.5) {
    const years = rem / Math.max(goalRefIncome * 0.1, 1) / 12;
    return {
      emoji: "🦄",
      severity: "nuclear",
      text: `Menudo soñador: esto no te lo compras ni con la lotería. Pides ${fm(needed)}/mes y ni siquiera ahorras nada (tu neto histórico es ${fm(net)}/mes). A este paso: ${years.toFixed(1).replace(".", ",")} años.`,
    };
  }
  if (needed !== null && net > 0 && needed > net * 1.5) {
    const years = rem / Math.max(net, 1) / 12;
    return {
      emoji: "🦄",
      severity: "nuclear",
      text: pick(goal.id, [
        `Menudo soñador: esto no te lo compras ni con la lotería. Pides ${fm(needed)}/mes y tu ahorro neto medio es ${fm(net)}/mes.`,
        `${fm(needed)}/mes para «${goal.name}» siendo que ahorras ${fm(net)}/mes. A ese ritmo lo cumples en ${years.toFixed(1).replace(".", ",")} años. Sueña, pero con calculator.`,
        `La aritmética dice que necesitas ${fp(needed / net)} de tu ahorro mensual real. La lotería tiene mejores probabilidades que este plan.`,
      ]),
    };
  }
  if (needed !== null && net <= 0 && rem > 0) {
    return {
      emoji: "🦄",
      severity: "nuclear",
      text: `Quieres ${fm(goal.targetAmount)} y tu ahorro neto histórico es ${fm(net)}/mes (sí, en negativo). Esto no es un objetivo, es una plegaria.`,
    };
  }

  // 4. Sin fecha = nunca
  if (!goal.targetDate) {
    return {
      emoji: "📅",
      severity: "petty",
      text: pick(goal.id, [
        "Sin fecha límite. Traducción: nunca. Los sueños sin deadline se llaman deseos.",
        "Objetivo sin fecha. Es decir, un post-it bonito en la nevera.",
        "Sin plazo no hay plan, hay intención. Y las intenciones no pagan entradas de avión.",
      ]),
    };
  }

  // 5. Fecha ya vencida
  if (mLeft !== null && mLeft <= 0) {
    return {
      emoji: "⌛",
      severity: "nuclear",
      text: `La fecha pasó y te faltan ${fm(rem)}. La puntualidad tampoco era lo tuyo, ¿verdad?`,
    };
  }

  // 6. Pinterest: casi sin empezar
  if (ratio < 0.05) {
    return {
      emoji: "📌",
      severity: "petty",
      text: pick(goal.id, [
        `Al ${fp(ratio)}. Esto no es un objetivo, es un tablero de Pinterest.`,
        `${fm(goal.savedAmount)} de ${fm(goal.targetAmount)}. Has puesto la primera piedra y luego te has ido a almorzar.`,
      ]),
    };
  }

  // 7. Casi listo
  if (ratio >= 0.85) {
    return {
      emoji: "🤞",
      severity: "suspicious",
      text: pick(goal.id, [
        `Solo faltan ${fm(rem)}. Apostamos a que justo ahora se rompe la lavadora.`,
        `Te falta ${fm(rem)}. Es el tramo donde todo el mundo se relaja y se lo gasta en una cena «que lo merece».`,
      ]),
    };
  }

  // 8. Más barato que tus vicios
  if (restaurantSpend > 0 && goal.targetAmount < restaurantSpend * 1.2) {
    return {
      emoji: "🍽️",
      severity: "spicy",
      text: `«${goal.name}» cuesta ${fm(goal.targetAmount)} y este mes te has dejado ${fm(restaurantSpend)} en restaurantes. Tu objetivo es más barato que tus antojos: reevalúa tus prioridades.`,
    };
  }

  // 9. Coleccionista de sueños
  if (goalCountRef.length >= 5) {
    return {
      emoji: "🧾",
      severity: "petty",
      text: `${goalCountRef.length} objetivos abiertos. Coleccionista de sueños con cartera de becario.`,
    };
  }

  // 10. Ritmo
  if (needed !== null) {
    return {
      emoji: "⏳",
      severity: "suspicious",
      text: `Necesitas ${fm(needed)}/mes durante ${mLeft} meses. Sin excusas, sin «el mes que viene», sin lotería.`,
    };
  }

  return { emoji: "🤷", severity: "petty", text: "Objetivo sin plazo ni plan. Mi procrastinación favorita." };
}

/** Quick single-line roast appended to mutation flash banners! */
export async function flashRoastForTransaction(
  uid: number,
  tx: { type: string; amount: number; date: string; location: string | null; categoryId: number | null; description: string },
) {
  const profile = await buildFinancialProfile(uid, tx.date.slice(0, 7));
  const fm = (v: number) => formatMoney(v, profile.currency, profile.locale);
  const fp = (v: number) => formatPercent(v, profile.locale);

  if (tx.type === "transfer") {
    return tx.amount <= 25 ? "Mover calderilla entre tus propias cuentas no te hace más rico." : "Tu patrimonio sigue exactamente igual, pero qué bonito se ve.";
  }
  if (tx.type === "income") {
    return "Alegría temporal registrada. Intenta que llegue vivo al día 15.";
  }

  // 1. Out of area?
  if (tx.location && !isOnlinePlace(tx.location) && profile.geo.homeName) {
    const c = resolvePlace(tx.location);
    const dist =
      c && c.lat !== null && c.lon !== null && profile.geo.homeLat !== null && profile.geo.homeLon !== null
        ? Math.round(haversineKm(profile.geo.homeLat, profile.geo.homeLon, c.lat, c.lon))
        : null;
    if (normalizePlaceKey(tx.location) !== normalizePlaceKey(profile.geo.homeName) && (dist === null || dist > 80)) {
      return `¿Cómo coño te pudiste permitir este viaje? ${tx.location}${dist ? ` está a ${formatKm(dist, profile.locale)} de ${profile.geo.homeName}` : ` está fuera de ${profile.geo.homeName}`}.`;
    }
  }
  // 2. Unaffordable?
  const refInc = profile.monthly.income > 0 ? profile.monthly.income : profile.monthly.histIncomeMean;
  const shLiq = profile.balances.liquidBalance > 0 ? tx.amount / profile.balances.liquidBalance : 0;
  const shInc = refInc > 0 ? tx.amount / refInc : 0;
  if (shLiq >= 0.15 || shInc >= 0.25) {
    return `No puedes permitirte eso (${shInc >= 0.25 ? fp(shInc) + " de tu ingreso" : fp(shLiq) + " de tu saldo líquido"}).`;
  }
  // 3. Outlier?
  const z = profile.tickets.n >= 4 ? zScore(tx.amount, profile.tickets.mean, profile.tickets.std) : null;
  if ((profile.tickets.n >= 5 && tx.amount > profile.tickets.upperFence) || (z !== null && z >= 1.6)) {
    return `Oh vaya, perdone usted, Tío Gilito (${fmtZ(z)}, P${Math.round(percentileRank(profile.tickets.sorted, tx.amount))}).`;
  }
  // 4. Tiny?
  if (tx.amount <= 5) {
    return `1 GiB de Argon2id para apuntar ${fm(tx.amount)}. Maravilloso.`;
  }
  // 5. .99?
  const cents = Math.round((tx.amount % 1) * 100);
  if (cents === 99 || cents === 95) {
    return `Otra víctima del «,${cents}».`;
  }
  return `Percentil P${Math.round(percentileRank(profile.tickets.sorted, tx.amount))} de tus gastos (${fmtZ(z)}).`;
}

export async function flashRoastForAccount(uid: number) {
  const profile = await buildFinancialProfile(uid, currentMonthKey());
  const fm = (v: number) => formatMoney(v, profile.currency, profile.locale);
  const n = profile.balances.activeAccounts;
  const per = profile.balances.netWorthPerAccount;
  if ((n >= 3 && per < 8000) || n >= 5 || (n >= 2 && profile.balances.netWorth <= 500)) {
    return `Tu nivel económico no justifica una complejidad financiera tan alta (${n} cuentas para ${fm(profile.balances.netWorth)} = ${fm(per)}/cuenta).`;
  }
  return `Ya llevas ${n} cuenta${n === 1 ? "" : "s"} (${fm(per)}/cuenta).`;
}

export type CategoryRef = CategoryRow;
