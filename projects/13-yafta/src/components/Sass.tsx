import { AppLink as Link } from "@/components/AppLink";
import { Icon } from "./Icons";
import { STRETCH_CONTENT } from "./ui";
import { formatMoney, formatNumber } from "@/lib/format";
import type { OutlierDot, Severity, Verdict, WeekdayPoint } from "@/lib/profiler";
import type { BenfordResult } from "@/lib/stats";

const SEV_META: Record<
  Severity,
  { label: string; border: string; bg: string; badge: string; accent: string }
> = {
  nuclear: {
    label: "CRÍTICO",
    border: "border-rose-500/35 hover:border-rose-400/60",
    bg: "from-rose-500/14 via-fuchsia-500/6 to-transparent",
    badge: "border-rose-400/35 bg-rose-500/18 text-rose-200",
    accent: "text-rose-300",
  },
  spicy: {
    label: "PICANTE",
    border: "border-amber-400/30 hover:border-amber-300/55",
    bg: "from-amber-500/12 via-orange-500/5 to-transparent",
    badge: "border-amber-400/35 bg-amber-500/18 text-amber-200",
    accent: "text-amber-300",
  },
  petty: {
    label: "MEZQUINO",
    border: "border-fuchsia-400/25 hover:border-fuchsia-300/50",
    bg: "from-fuchsia-500/10 via-indigo-500/5 to-transparent",
    badge: "border-fuchsia-400/30 bg-fuchsia-500/15 text-fuchsia-200",
    accent: "text-fuchsia-300",
  },
  suspicious: {
    label: "SOSPECHOSO",
    border: "border-cyan-400/25 hover:border-cyan-300/50",
    bg: "from-cyan-500/10 via-emerald-500/5 to-transparent",
    badge: "border-cyan-400/30 bg-cyan-500/15 text-cyan-200",
    accent: "text-cyan-300",
  },
};

export function severityLabel(severity: Severity) {
  return SEV_META[severity].label;
}

/** Full clickable judgment card with hard-data chips and explicit math proof. */
export function VerdictCard({
  verdict,
  compact = false,
}: {
  verdict: Verdict;
  compact?: boolean;
}) {
  const meta = SEV_META[verdict.severity];
  const body = (
    <>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-black/30 text-xl">
          {verdict.emoji}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-[0.12em] ${meta.badge}`}
            >
              {meta.label}
            </span>
            <span className="text-[10px] uppercase tracking-[0.14em] text-white/35">
              {verdict.domain}
            </span>
          </div>
          <h3 className={`mt-1.5 font-semibold tracking-tight text-white ${compact ? "text-sm" : "text-base"}`}>
            {verdict.headline}
          </h3>
          <p className={`mt-1 leading-relaxed text-white/70 ${compact ? "text-xs" : "text-sm"}`}>
            {verdict.roast}
          </p>
        </div>
      </div>

      {verdict.evidence.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {verdict.evidence.map((chip) => (
            <span
              key={chip}
              className="num rounded-lg border border-white/10 bg-black/35 px-2 py-0.5 font-mono text-[11px] text-white/80"
            >
              {chip}
            </span>
          ))}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/8 pt-2.5 text-[11px]">
        <p className="num min-w-0 flex-1 font-mono text-white/45">
          <span className="mr-1.5 text-white/25">∑</span>
          {verdict.formula}
        </p>
        {verdict.href && (
          <span className={`inline-flex shrink-0 items-center gap-1 font-semibold ${meta.accent}`}>
            {verdict.cta ?? "Investigar"}
            <Icon name="right" className="h-3.5 w-3.5 transition group-hover/v:translate-x-0.5" />
          </span>
        )}
      </div>
    </>
  );

  const shellClass = `group/v relative rounded-2xl border bg-gradient-to-br ${meta.bg} ${meta.border} p-4 backdrop-blur-md transition`;

  if (verdict.href) {
    return (
      <article className={`${shellClass} cursor-pointer hover:-translate-y-0.5`}>
        <Link
          href={verdict.href}
          aria-label={verdict.headline}
          className="absolute inset-0 z-0 rounded-2xl focus-visible:outline-2 focus-visible:outline-indigo-400"
        />
        <div className={STRETCH_CONTENT}>{body}</div>
      </article>
    );
  }
  return <article className={shellClass}>{body}</article>;
}

/** Sleek 1-row banner used at the top of the dashboard and section pages. */
export function VerdictStrip({
  verdict,
  score,
  totalVerdicts,
  month,
}: {
  verdict: Verdict;
  score: number;
  totalVerdicts: number;
  month: string;
}) {
  const meta = SEV_META[verdict.severity];
  const tribunalHref = `/juicios?m=${month}`;
  return (
    <section
      className={`group/strip relative overflow-hidden rounded-2xl border bg-gradient-to-r ${meta.bg} ${meta.border} p-4 backdrop-blur-md transition hover:bg-white/[0.03]`}
    >
      <Link
        href={tribunalHref}
        aria-label="Abrir el Tribunal financiero"
        className="absolute inset-0 z-0 rounded-2xl focus-visible:outline-2 focus-visible:outline-indigo-400"
      />
      <div className={`${STRETCH_CONTENT} flex flex-wrap items-center gap-4`}>
        <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-2xl border border-white/15 bg-black/40">
          <span className={`num text-base font-bold leading-none ${meta.accent}`}>{score}</span>
          <span className="mt-0.5 text-[8px] uppercase tracking-[0.14em] text-white/40">juicio</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-[0.12em] ${meta.badge}`}>
              {verdict.emoji} VEREDICTO · {meta.label}
            </span>
            {verdict.evidence.slice(0, 3).map((chip) => (
              <span key={chip} className="num font-mono text-[11px] text-white/55">
                {chip}
              </span>
            ))}
          </div>
          <p className="mt-1 text-base font-semibold tracking-tight text-white">
            «{verdict.headline}»
          </p>
          <p className="mt-0.5 text-xs text-white/65">{verdict.roast}</p>
        </div>
        <Link href={tribunalHref} className="btn btn-ghost shrink-0">
          <Icon name="gavel" className="h-4 w-4 text-brand-300" />
          Ver {totalVerdicts} juicio{totalVerdicts === 1 ? "" : "s"}
          <Icon name="right" className="h-3.5 w-3.5" />
        </Link>
      </div>
    </section>
  );
}

/** Tiny inline data-backed roast line for cards (accounts, budgets, goals, sections). */
export function MicroRoast({
  emoji,
  text,
  severity = "suspicious",
  href,
}: {
  emoji: string;
  text: string;
  severity?: Severity;
  href?: string;
}) {
  const meta = SEV_META[severity];
  const inner = (
    <span className={`flex items-start gap-1.5 rounded-xl border bg-gradient-to-r px-2.5 py-1.5 text-[11px] leading-snug text-white/75 ${meta.bg} ${meta.border}`}>
      <span className="shrink-0">{emoji}</span>
      <span className="min-w-0 flex-1">{text}</span>
    </span>
  );
  if (href) {
    return (
      <Link href={href} className="block transition hover:brightness-110">
        {inner}
      </Link>
    );
  }
  return inner;
}

/** Circular gauge for the 0–100 Índice de Juicio. */
export function SassGauge({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const r = 58;
  const c = 2 * Math.PI * r;
  const stroke =
    clamped >= 75 ? "#fb7185" : clamped >= 50 ? "#fbbf24" : clamped >= 30 ? "#c084fc" : "#22d3ee";
  const label =
    clamped >= 75 ? "IMPRESENTABLE" : clamped >= 50 ? "CUESTIONABLE" : clamped >= 30 ? "SOSPECHOSO" : "ABURRIDO";

  return (
    <div className="relative h-36 w-36 shrink-0">
      <svg viewBox="0 0 144 144" className="h-full w-full -rotate-90">
        <circle cx="72" cy="72" r={r} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="12" />
        <circle
          cx="72"
          cy="72"
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={`${(clamped / 100) * c} ${c}`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="num text-4xl font-bold tracking-tight" style={{ color: stroke }}>
          {clamped}
        </span>
        <span className="mt-0.5 text-[9px] font-semibold tracking-[0.16em] text-white/50">
          {label}
        </span>
      </div>
    </div>
  );
}

/**
 * Box-and-whisker + Tukey upper fence plot using a log scale (1 + x) so a 900 €
 * rent doesn't squash all 25 € dinners into a single pixel. Outliers are clickable!
 */
export function DistributionPlot({
  min,
  q1,
  median,
  q3,
  p90,
  upperFence,
  max,
  outliers,
  currency,
  locale,
}: {
  min: number;
  q1: number;
  median: number;
  q3: number;
  p90: number;
  upperFence: number;
  max: number;
  outliers: OutlierDot[];
  currency: string;
  locale: string;
}) {
  const fm = (v: number) => formatMoney(v, currency, locale, { compact: true });
  const topVal = Math.max(max, upperFence, 10);
  const scale = (v: number) => {
    const clamped = Math.max(0, Math.min(v, topVal));
    return (Math.log10(1 + clamped) / Math.log10(1 + topVal)) * 100;
  };
  const xMin = scale(min);
  const xQ1 = scale(q1);
  const xMed = scale(median);
  const xQ3 = scale(q3);
  const xFence = scale(Math.min(upperFence, topVal));
  const visibleOutliers = outliers.slice(0, 14);

  return (
    <div>
      <div className="relative h-24 w-full select-none">
        {/* Track */}
        <div className="absolute inset-x-0 top-10 h-1 rounded-full bg-white/10" />
        {/* Whisker min → fence */}
        <div
          className="absolute top-[39px] h-[3px] bg-indigo-400/50"
          style={{ left: `${xMin}%`, width: `${Math.max(xFence - xMin, 0.5)}%` }}
        />
        {/* IQR box Q1 → Q3 */}
        <div
          className="absolute top-6 h-9 rounded-lg border border-indigo-400/60 bg-indigo-500/25"
          style={{ left: `${xQ1}%`, width: `${Math.max(xQ3 - xQ1, 2)}%` }}
          title={`IQR: ${fm(q1)} – ${fm(q3)}`}
        />
        {/* Median line */}
        <div
          className="absolute top-5 h-11 w-[2.5px] rounded-full bg-emerald-300"
          style={{ left: `${xMed}%` }}
          title={`Mediana: ${fm(median)}`}
        />
        {/* Tukey upper fence Q3 + 1.5*IQR */}
        <div
          className="absolute top-4 h-13 border-l-2 border-dashed border-amber-400/80"
          style={{ left: `${xFence}%` }}
          title={`Valla Tukey Q3 + 1,5·IQR: ${fm(upperFence)}`}
        />
        <span
          className="num absolute -top-0.5 -translate-x-1/2 whitespace-nowrap text-[10px] font-medium text-amber-300"
          style={{ left: `${Math.min(Math.max(xFence, 10), 90)}%` }}
        >
          Tukey {fm(upperFence)}
        </span>

        {/* Clickable outlier dots */}
        {visibleOutliers.map((dot, idx) => {
          const left = scale(dot.amount);
          const jitter = ((idx % 3) - 1) * 9;
          return (
            <Link
              key={dot.id}
              href={`/transacciones/${dot.id}`}
              title={`${dot.description} (${formatMoney(dot.amount, currency, locale)}) · P${Math.round(dot.percentile)} — toca para abrir`}
              className="absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-rose-200 bg-rose-500 shadow-[0_0_12px_rgba(244,63,94,.85)] transition hover:z-20 hover:scale-150"
              style={{ left: `${left}%`, top: `${42 + jitter}px` }}
            />
          );
        })}

        {/* Bottom axis labels */}
        <span className="num absolute bottom-0 left-0 text-[10px] text-white/40">{fm(min)}</span>
        <span
          className="num absolute bottom-0 -translate-x-1/2 text-[10px] font-semibold text-emerald-300"
          style={{ left: `${Math.min(Math.max(xMed, 12), 88)}%` }}
        >
          Med {fm(median)}
        </span>
        <span className="num absolute bottom-0 right-0 text-[10px] text-rose-300">{fm(max)}</span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
        {[
          { k: "Q1 (25%)", v: fm(q1) },
          { k: "Mediana", v: fm(median) },
          { k: "Q3 (75%)", v: fm(q3) },
          { k: "P90", v: fm(p90) },
          { k: "Valla Tukey", v: fm(upperFence) },
        ].map((item) => (
          <div key={item.k} className="panel-tight px-2.5 py-2">
            <span className="block text-[10px] uppercase tracking-[0.12em] text-white/40">{item.k}</span>
            <span className="num mt-0.5 block font-semibold text-white/85">{item.v}</span>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-white/35">
        Escala logarítmica <code className="font-mono">log₁₀(1 + x)</code>. Los puntos rojos son outliers por encima de{" "}
        <code className="font-mono">Q3 + 1,5·IQR</code> — tócalos para abrir el recibo de tu vergüenza.
      </p>
    </div>
  );
}

/** Weekday average daily spend bar chart (Mon–Sun). */
export function WeekdayBars({
  days,
  currency,
  locale,
}: {
  days: WeekdayPoint[];
  currency: string;
  locale: string;
}) {
  const max = Math.max(1, ...days.map((d) => d.avgPerCalendarDay));
  return (
    <div>
      <div className="flex h-36 items-end gap-2">
        {days.map((d) => {
          const pct = (d.avgPerCalendarDay / max) * 100;
          return (
            <div key={d.label} className="group flex h-full flex-1 flex-col items-center justify-end gap-1">
              <span className="num text-[10px] text-white/50 opacity-0 transition group-hover:opacity-100">
                {formatMoney(d.avgPerCalendarDay, currency, locale, { compact: true })}
              </span>
              <div
                className="w-full rounded-t-lg transition-all group-hover:brightness-125"
                style={{
                  height: `${Math.max(pct, d.total > 0 ? 6 : 2)}%`,
                  background: d.isWeekend
                    ? "linear-gradient(to top, rgba(244,63,94,.7), #fb7185)"
                    : "linear-gradient(to top, rgba(99,102,241,.6), #818cf8)",
                }}
                title={`${d.label}: ${formatMoney(d.avgPerCalendarDay, currency, locale)}/día (${d.count} gastos, total ${formatMoney(d.total, currency, locale)})`}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-2">
        {days.map((d) => (
          <span
            key={d.label}
            className={`flex-1 text-center text-[10px] uppercase tracking-wide ${
              d.isWeekend ? "font-semibold text-rose-300/80" : "text-white/40"
            }`}
          >
            {d.short}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Benford's Law leading-digit actual vs expected bar chart. */
export function BenfordChart({ result, locale }: { result: BenfordResult; locale: string }) {
  const max = Math.max(
    0.35,
    ...result.digits.flatMap((d) => [d.observed, d.expected]),
  );
  return (
    <div>
      <div className="flex h-36 items-end gap-2">
        {result.digits.map((d) => (
          <div key={d.digit} className="group relative flex h-full flex-1 items-end justify-center gap-[2px]">
            <div
              className="w-2/5 rounded-t bg-white/25"
              style={{ height: `${(d.expected / max) * 100}%` }}
              title={`Esperado Benford (${d.digit}): ${(d.expected * 100).toFixed(1)}%`}
            />
            <div
              className={`w-2/5 rounded-t transition group-hover:brightness-125 ${
                Math.abs(d.observed - d.expected) > 0.08
                  ? "bg-gradient-to-t from-rose-600/80 to-rose-400"
                  : "bg-gradient-to-t from-emerald-600/75 to-emerald-400"
              }`}
              style={{ height: `${Math.max((d.observed / max) * 100, d.count > 0 ? 4 : 1)}%` }}
              title={`Tus gastos (${d.digit}): ${(d.observed * 100).toFixed(1)}% (${formatNumber(d.count, locale)} tickets)`}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        {result.digits.map((d) => (
          <span key={d.digit} className="num flex-1 text-center font-mono text-[11px] text-white/55">
            {d.digit}
          </span>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-white/50">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-white/30" /> Teórico Benford log₁₀(1 + 1/d)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-emerald-400" /> Tus gastos (normal)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-rose-400" /> Desviación &gt;8 pp
        </span>
        <span className="num ml-auto font-mono text-white/65">
          χ² = {result.chiSquare.toFixed(2).replace(".", ",")} (n = {result.n})
        </span>
      </div>
    </div>
  );
}
