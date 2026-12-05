/** Pure descriptive & inferential stats. Sample variance uses Bessel's (n - 1). */

export function sortAsc(values: number[]) {
  return [...values].filter(Number.isFinite).sort((a, b) => a - b);
}

export function sum(values: number[]) {
  return values.reduce((acc, v) => acc + v, 0);
}

export function mean(values: number[]) {
  if (values.length === 0) return 0;
  return sum(values) / values.length;
}

/** R-7 linear interpolation quantile (same default as R, NumPy, Excel). */
export function quantile(sorted: number[], p: number) {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const clamped = Math.min(1, Math.max(0, p));
  const index = (sorted.length - 1) * clamped;
  const lo = Math.floor(index);
  const hi = Math.ceil(index);
  const frac = index - lo;
  return sorted[lo] + (sorted[hi] - sorted[lo]) * frac;
}

export function median(values: number[]) {
  return quantile(sortAsc(values), 0.5);
}

/** Sample standard deviation with Bessel's correction (n - 1). */
export function sampleStdDev(values: number[]) {
  const n = values.length;
  if (n < 2) return 0;
  const mu = mean(values);
  const sse = values.reduce((acc, v) => acc + (v - mu) ** 2, 0);
  return Math.sqrt(sse / (n - 1));
}

/** Median Absolute Deviation (robust scale estimator for heavy-tailed spending). */
export function mad(values: number[]) {
  if (values.length === 0) return 0;
  const med = median(values);
  return median(values.map((v) => Math.abs(v - med)));
}

/** Standard z-score: (x - μ) / s. Returns null when spread is undefined/zero. */
export function zScore(x: number, mu: number, std: number): number | null {
  if (!Number.isFinite(std) || std <= 1e-9) return null;
  return (x - mu) / std;
}

/**
 * Iglewicz & Hoaglin modified z-score: 0.6745 * (x - med) / MAD.
 * Threshold |M| > 3.5 flags an outlier even on skewed expense distributions.
 */
export function modifiedZScore(x: number, med: number, madVal: number): number | null {
  if (!Number.isFinite(madVal) || madVal <= 1e-9) return null;
  return (0.6745 * (x - med)) / madVal;
}

export function iqrFences(sorted: number[]) {
  const q1 = quantile(sorted, 0.25);
  const med = quantile(sorted, 0.5);
  const q3 = quantile(sorted, 0.75);
  const iqr = q3 - q1;
  return {
    q1,
    med,
    q3,
    iqr,
    lower: q1 - 1.5 * iqr,
    upper: q3 + 1.5 * iqr,
    extremeUpper: q3 + 3 * iqr,
    p90: quantile(sorted, 0.9),
    p95: quantile(sorted, 0.95),
  };
}

/** Mid-rank empirical percentile in [0, 100]. */
export function percentileRank(sorted: number[], x: number) {
  if (sorted.length === 0) return 0;
  let below = 0;
  let equal = 0;
  for (const v of sorted) {
    if (v < x) below += 1;
    else if (v === x) equal += 1;
    else break;
  }
  return ((below + 0.5 * equal) / sorted.length) * 100;
}

/** Coefficient of variation s / μ (unitless volatility). */
export function coefficientOfVariation(values: number[]) {
  const mu = mean(values);
  if (values.length < 2 || Math.abs(mu) <= 1e-9) return 0;
  return sampleStdDev(values) / Math.abs(mu);
}

/**
 * Herfindahl-Hirschman Index on [0, 10000].
 * Antitrust economists treat >2,500 as "highly concentrated".
 */
export function herfindahlIndex(shares: number[]) {
  return Math.round(shares.reduce((acc, s) => acc + (s * 100) ** 2, 0));
}

/** Normalized Shannon entropy H / ln(k) in [0, 1]. */
export function shannonEntropyNormalized(shares: number[]) {
  const positive = shares.filter((s) => s > 0);
  if (positive.length <= 1) return 0;
  const h = -positive.reduce((acc, s) => acc + s * Math.log(s), 0);
  return h / Math.log(positive.length);
}

/** OLS linear regression slope (Δy per step x = 0, 1, ..., n-1). */
export function linearSlope(ys: number[]) {
  const n = ys.length;
  if (n < 2) return 0;
  const xBar = (n - 1) / 2;
  const yBar = mean(ys);
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i += 1) {
    num += (i - xBar) * (ys[i] - yBar);
    den += (i - xBar) ** 2;
  }
  return den === 0 ? 0 : num / den;
}

/** Gini coefficient in [0, 1] for non-negative values (0 = all equal, 1 = one monster expense). */
export function gini(values: number[]) {
  const sorted = sortAsc(values.filter((v) => v >= 0));
  const n = sorted.length;
  if (n < 2) return 0;
  const total = sum(sorted);
  if (total <= 0) return 0;
  let weighted = 0;
  for (let i = 0; i < n; i += 1) {
    weighted += (i + 1) * sorted[i];
  }
  return (2 * weighted) / (n * total) - (n + 1) / n;
}

export type BenfordResult = {
  n: number;
  chiSquare: number;
  /** Critical χ²(df=8) at α=0.05 is 15.51; α=0.01 is 20.09 */
  suspicious: boolean;
  digits: Array<{ digit: number; observed: number; expected: number; count: number }>;
};

/** Leading-digit Benford's Law χ² goodness-of-fit test (df = 8). */
export function benfordTest(values: number[]): BenfordResult {
  const counts = Array<number>(10).fill(0);
  let n = 0;
  for (const v of values) {
    const abs = Math.abs(v);
    if (!Number.isFinite(abs) || abs < 1) continue;
    const lead = Number(abs.toExponential()[0]);
    if (lead >= 1 && lead <= 9) {
      counts[lead] += 1;
      n += 1;
    }
  }
  let chiSquare = 0;
  const digits = Array.from({ length: 9 }, (_, i) => {
    const digit = i + 1;
    const expected = Math.log10(1 + 1 / digit);
    const expCount = n * expected;
    const count = counts[digit];
    const observed = n > 0 ? count / n : 0;
    if (expCount > 0) chiSquare += (count - expCount) ** 2 / expCount;
    return { digit, observed, expected, count };
  });
  return {
    n,
    chiSquare,
    suspicious: n >= 25 && chiSquare > 15.507,
    digits,
  };
}

export function fmtZ(z: number | null) {
  if (z === null || !Number.isFinite(z)) return "n/a";
  const sign = z > 0 ? "+" : "";
  return `${sign}${z.toFixed(1).replace(".", ",")}σ`;
}
