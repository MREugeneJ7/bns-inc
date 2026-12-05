import { AppLink as Link } from "@/components/AppLink";
import type { CSSProperties, ReactNode } from "react";
import { formatMoney, monthShortLabel } from "@/lib/format";
import type { BalancePoint, MonthPoint } from "@/lib/queries";

/** Renders a Link when `href` is given, a div otherwise. */
function Box({
  href,
  className,
  style,
  title,
  children,
}: {
  href?: string;
  className: string;
  style?: CSSProperties;
  title?: string;
  children?: ReactNode;
}) {
  if (href) {
    return (
      <Link href={href} className={className} style={style} title={title}>
        {children}
      </Link>
    );
  }
  return (
    <div className={className} style={style} title={title}>
      {children}
    </div>
  );
}

/* --------------------------------- donut --------------------------------- */

export type DonutSlice = {
  id: number | null;
  name: string;
  color: string;
  icon: string;
  total: number;
  share: number;
  count: number;
};

export function DonutChart({
  slices,
  currency,
  locale,
  label = "Total",
  hrefFor,
}: {
  slices: DonutSlice[];
  currency: string;
  locale: string;
  label?: string;
  hrefFor?: (slice: DonutSlice) => string | undefined;
}) {
  const total = slices.reduce((acc, s) => acc + s.total, 0);
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const top = slices.slice(0, 8);
  const arcs = top.map((slice, i) => {
    const offset = top.slice(0, i).reduce((acc, s) => acc + s.share * circumference, 0);
    const length = Math.max(slice.share * circumference - 2, 0.6);
    return { slice, offset, length };
  });

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
      <div className="relative h-40 w-40 shrink-0">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
          <circle cx="70" cy="70" r={radius} fill="none" stroke="rgba(255,255,255,.07)" strokeWidth="16" />
          {arcs.map(({ slice, offset, length }) => {
            const circle = (
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke={slice.color}
                strokeWidth="16"
                strokeDasharray={`${length} ${circumference - length}`}
                strokeDashoffset={-offset}
                className="transition-[stroke-width] hover:[stroke-width:20]"
              >
                <title>{`${slice.name}: ${formatMoney(slice.total, currency, locale)}`}</title>
              </circle>
            );
            const href = hrefFor?.(slice);
            return href ? (
              <a key={`${slice.id ?? "none"}-${slice.name}`} href={href} className="cursor-pointer">
                {circle}
              </a>
            ) : (
              <g key={`${slice.id ?? "none"}-${slice.name}`}>{circle}</g>
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[10px] uppercase tracking-[0.16em] text-white/40">{label}</span>
          <span className="num text-lg font-semibold">
            {formatMoney(total, currency, locale, { compact: true })}
          </span>
        </div>
      </div>
      <ul className="w-full space-y-1">
        {top.length === 0 && <li className="text-sm text-white/40">Sin movimientos en este periodo.</li>}
        {top.map((slice) => (
          <li key={`${slice.id ?? "none"}-${slice.name}`}>
            <Box
              href={hrefFor?.(slice)}
              className="group flex items-center gap-2.5 rounded-lg px-2 py-1 text-sm transition hover:bg-white/[0.06]"
            >
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: slice.color }} />
              <span className="truncate">
                {slice.icon} {slice.name}
              </span>
              <span className="num ml-auto shrink-0 font-medium text-white/80">
                {formatMoney(slice.total, currency, locale)}
              </span>
              <span className="num w-10 shrink-0 text-right text-xs text-white/40">
                {(slice.share * 100).toFixed(0)}%
              </span>
            </Box>
          </li>
        ))}
        {slices.length > 8 && (
          <li className="px-2 pt-1 text-xs text-white/40">+{slices.length - 8} categorías más</li>
        )}
      </ul>
    </div>
  );
}

/* ----------------------------- grouped bars ------------------------------ */

export function MonthlyBars({
  data,
  currency,
  locale,
  hrefFor,
}: {
  data: MonthPoint[];
  currency: string;
  locale: string;
  hrefFor?: (month: string, kind: "income" | "expense") => string;
}) {
  const max = Math.max(1, ...data.flatMap((d) => [d.income, d.expense]));
  return (
    <div>
      <div className="flex h-48 items-end gap-2 sm:gap-4">
        {data.map((point) => (
          <div key={point.month} className="group flex h-full flex-1 flex-col justify-end gap-1">
            <div className="relative flex h-full items-end justify-center gap-[3px]">
              <Box
                href={hrefFor?.(point.month, "income")}
                className="block w-1/3 min-w-[6px] rounded-t-md bg-gradient-to-t from-emerald-600/70 to-emerald-400 transition-all hover:brightness-125"
                style={{ height: `${Math.max((point.income / max) * 100, 2)}%` }}
                title={`Ingresos ${formatMoney(point.income, currency, locale)}`}
              />
              <Box
                href={hrefFor?.(point.month, "expense")}
                className="block w-1/3 min-w-[6px] rounded-t-md bg-gradient-to-t from-rose-600/70 to-rose-400 transition-all hover:brightness-125"
                style={{ height: `${Math.max((point.expense / max) * 100, 2)}%` }}
                title={`Gastos ${formatMoney(point.expense, currency, locale)}`}
              />
              <span className="num pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 rounded-md bg-black/80 px-1.5 py-0.5 text-[10px] text-white/85 opacity-0 transition group-hover:opacity-100">
                {formatMoney(point.income - point.expense, currency, locale, { compact: true, sign: true })}
              </span>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2 sm:gap-4">
        {data.map((point) => (
          <div key={point.month} className="flex-1 text-center text-[10px] uppercase tracking-wide text-white/40">
            {monthShortLabel(point.month, locale)}
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-4 text-[11px] text-white/50">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-400" /> Ingresos
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-rose-400" /> Gastos
        </span>
        {hrefFor && <span className="ml-auto text-white/30">Toca una barra para ver sus movimientos</span>}
      </div>
    </div>
  );
}

/* ------------------------------ single series ------------------------------ */

export function SeriesBars({
  data,
  color,
  currency,
  locale,
  hrefFor,
}: {
  data: { month: string; value: number }[];
  color: string;
  currency: string;
  locale: string;
  hrefFor?: (month: string) => string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div>
      <div className="flex h-40 items-end gap-2 sm:gap-3">
        {data.map((point) => (
          <div key={point.month} className="group relative flex h-full flex-1 items-end">
            <Box
              href={hrefFor?.(point.month)}
              className="block w-full rounded-t-lg transition-all hover:brightness-125"
              style={{
                height: `${Math.max((point.value / max) * 100, 2)}%`,
                background: `linear-gradient(to top, ${color}99, ${color})`,
              }}
              title={formatMoney(point.value, currency, locale)}
            />
            <span className="num pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] text-white/60 opacity-0 transition group-hover:opacity-100">
              {formatMoney(point.value, currency, locale, { compact: true })}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2 sm:gap-3">
        {data.map((point) => (
          <div key={point.month} className="flex-1 text-center text-[10px] uppercase tracking-wide text-white/40">
            {monthShortLabel(point.month, locale)}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------- area line ------------------------------- */

export function BalanceArea({
  points,
  currency,
  locale,
  id = "balanceArea",
  color = "#a5b4fc",
}: {
  points: BalancePoint[];
  currency: string;
  locale: string;
  id?: string;
  color?: string;
}) {
  const width = 640;
  const height = 190;
  const padX = 6;
  const padTop = 14;
  const padBottom = 10;
  const values = points.map((p) => p.balance);
  const min = Math.min(...values, 0);
  const max = Math.max(...values, 1);
  const span = max - min || 1;
  const n = points.length;

  const xAt = (i: number) => (n === 1 ? width / 2 : padX + (i * (width - padX * 2)) / (n - 1));
  const yAt = (v: number) => padTop + ((max - v) / span) * (height - padTop - padBottom);

  const line = points
    .map((p, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)} ${yAt(p.balance).toFixed(1)}`)
    .join(" ");
  const area = `${line} L${xAt(n - 1).toFixed(1)} ${height - padBottom} L${xAt(0).toFixed(1)} ${height - padBottom} Z`;
  const last = points[points.length - 1];

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-44 w-full" preserveAspectRatio="none">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.5" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((r) => (
          <line
            key={r}
            x1="0"
            x2={width}
            y1={padTop + r * (height - padTop - padBottom)}
            y2={padTop + r * (height - padTop - padBottom)}
            stroke="rgba(255,255,255,.07)"
            strokeWidth="1"
          />
        ))}
        <path d={area} fill={`url(#${id})`} />
        <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />
        {last && (
          <circle cx={xAt(n - 1)} cy={yAt(last.balance)} r="4.5" fill={color} stroke="#0b101c" strokeWidth="2" />
        )}
      </svg>
      <div className="mt-1 flex justify-between text-[10px] uppercase tracking-wide text-white/40">
        {points.map((p) => (
          <span key={p.month}>{monthShortLabel(p.month, locale)}</span>
        ))}
      </div>
      <p className="num mt-2 text-xs text-white/45">
        De {formatMoney(points[0]?.balance ?? 0, currency, locale, { compact: true })} a{" "}
        <span className="font-semibold text-white/80">
          {formatMoney(last?.balance ?? 0, currency, locale, { compact: true })}
        </span>
      </p>
    </div>
  );
}

/* ------------------------------- share bar ------------------------------- */

export function ShareBar({ slices }: { slices: DonutSlice[] }) {
  const top = slices.slice(0, 6);
  return (
    <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/8">
      {top.map((slice) => (
        <div
          key={`${slice.id ?? "none"}-${slice.name}`}
          style={{ width: `${Math.max(slice.share * 100, 1.5)}%`, background: slice.color }}
          title={`${slice.name} ${(slice.share * 100).toFixed(0)}%`}
        />
      ))}
    </div>
  );
}

/* ------------------------------ daily bars ------------------------------- */

export function DailyBars({
  days,
  locale,
  currency,
  hrefFor,
}: {
  days: { day: string; total: number }[];
  locale: string;
  currency: string;
  hrefFor?: (day: string) => string;
}) {
  const max = Math.max(1, ...days.map((d) => d.total));
  return (
    <div className="flex h-24 items-end gap-[2px]">
      {days.map((d) => {
        const weekday = new Date(`${d.day}T00:00:00Z`).getUTCDay();
        const isWeekend = weekday === 0 || weekday === 6;
        return (
          <Box
            key={d.day}
            href={d.total > 0 ? hrefFor?.(d.day) : undefined}
            className="block flex-1 rounded-sm transition-all hover:brightness-150"
            style={{
              height: `${Math.max((d.total / max) * 100, d.total > 0 ? 6 : 1.5)}%`,
              background:
                d.total > 0
                  ? isWeekend
                    ? "rgba(244,114,182,.75)"
                    : "rgba(129,140,248,.7)"
                  : "rgba(255,255,255,.08)",
            }}
            title={`${d.day}: ${formatMoney(d.total, currency, locale)}`}
          />
        );
      })}
    </div>
  );
}

/* ------------------------------ progress ring ----------------------------- */

export function ProgressRing({
  ratio,
  color,
  size = 160,
  children,
}: {
  ratio: number;
  color: string;
  size?: number;
  children?: ReactNode;
}) {
  const r = 64;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(ratio, 1));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
        <circle cx="80" cy="80" r={r} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="14" />
        <circle
          cx="80"
          cy="80"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={`${clamped * c} ${c}`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}
