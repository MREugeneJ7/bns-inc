import { AppLink as Link } from "@/components/AppLink";
import type { ReactNode } from "react";
import { Icon } from "./Icons";

/**
 * Children of a clickable card ignore pointer events (so clicks fall through to
 * the stretched link underneath) except real interactive elements.
 */
export const STRETCH_CONTENT =
  "pointer-events-none relative z-10 [&_a]:pointer-events-auto [&_button]:pointer-events-auto [&_input]:pointer-events-auto [&_select]:pointer-events-auto [&_textarea]:pointer-events-auto [&_label]:pointer-events-auto";

/** Panel. With `href` the whole card navigates; inner links/buttons keep working. */
export function Panel({
  children,
  className = "",
  href,
  label,
  id,
}: {
  children: ReactNode;
  className?: string;
  href?: string;
  label?: string;
  id?: string;
}) {
  if (!href) {
    return (
      <section id={id} className={`panel p-5 ${className}`}>
        {children}
      </section>
    );
  }
  return (
    <section
      id={id}
      className={`panel group/panel relative cursor-pointer p-5 transition hover:border-white/20 hover:bg-white/[0.03] ${className}`}
    >
      <Link
        href={href}
        aria-label={label ?? "Abrir sección"}
        className="absolute inset-0 z-0 rounded-[inherit] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400"
      />
      <div className={STRETCH_CONTENT}>{children}</div>
    </section>
  );
}

export function PanelHeader({
  title,
  subtitle,
  action,
  href,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  href?: string;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-sm font-semibold tracking-tight text-white/90">
          {href ? (
            <Link href={href} className="hover:underline">
              {title}
            </Link>
          ) : (
            title
          )}
        </h2>
        {subtitle && <p className="mt-0.5 text-xs text-white/45">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function SeeMore({ href, children = "Ver →" }: { href: string; children?: ReactNode }) {
  return (
    <Link href={href} className="shrink-0 text-xs font-medium text-brand-300 hover:underline">
      {children}
    </Link>
  );
}

const TONES: Record<string, string> = {
  neutral: "text-white",
  positive: "text-emerald-300",
  negative: "text-rose-300",
  accent: "text-brand-300",
  warn: "text-amber-300",
};

export function StatCard({
  label,
  value,
  hint,
  tone = "neutral",
  icon,
  href,
}: {
  label: string;
  value: string;
  hint?: ReactNode;
  tone?: string;
  icon?: string;
  href?: string;
}) {
  const body = (
    <div
      className={`panel group h-full p-4 transition ${
        href ? "hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.03]" : ""
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-white/45">
          {label}
        </span>
        {icon && (
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-white/8 text-white/55 transition group-hover:text-brand-300">
            <Icon name={icon} className="h-4 w-4" />
          </span>
        )}
      </div>
      <p className={`num mt-2 text-2xl font-semibold tracking-tight ${TONES[tone] ?? TONES.neutral}`}>
        {value}
      </p>
      {hint && <div className="mt-1 text-xs text-white/45">{hint}</div>}
      {href && (
        <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-white/30 transition group-hover:text-brand-300">
          Abrir <Icon name="right" className="h-3 w-3" />
        </span>
      )}
    </div>
  );
  if (href) {
    return (
      <Link href={href} className="block h-full">
        {body}
      </Link>
    );
  }
  return body;
}

export function Progress({
  value,
  max,
  color = "#6366f1",
  height = "h-2",
}: {
  value: number;
  max: number;
  color?: string;
  height?: string;
}) {
  const ratio = max > 0 ? Math.min(value / max, 1) : 0;
  const over = max > 0 && value > max;
  return (
    <div className={`w-full overflow-hidden rounded-full bg-white/8 ${height}`}>
      <div
        className="h-full rounded-full transition-all"
        style={{
          width: `${ratio * 100}%`,
          background: over ? "linear-gradient(90deg,#f43f5e,#fb7185)" : color,
        }}
      />
    </div>
  );
}

export function Pill({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "good" | "bad" | "warn" | "info";
}) {
  const map = {
    neutral: "bg-white/8 text-white/70 border-white/12",
    good: "bg-emerald-500/12 text-emerald-300 border-emerald-500/25",
    bad: "bg-rose-500/12 text-rose-300 border-rose-500/25",
    warn: "bg-amber-500/12 text-amber-300 border-amber-500/25",
    info: "bg-indigo-500/12 text-indigo-300 border-indigo-500/25",
  } as const;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${map[tone]}`}
    >
      {children}
    </span>
  );
}

export function EmptyState({
  icon = "spark",
  title,
  description,
  children,
}: {
  icon?: string;
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="panel flex flex-col items-center gap-3 px-6 py-12 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/8 text-brand-300">
        <Icon name={icon} className="h-6 w-6" />
      </span>
      <h3 className="text-base font-semibold">{title}</h3>
      {description && <p className="max-w-md text-sm text-white/50">{description}</p>}
      {children}
    </div>
  );
}

export function Flash({ ok, error }: { ok?: string; error?: string }) {
  return (
    <>
      {error && (
        <div className="wiggle mb-5 flex items-start gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          <Icon name="bolt" className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {ok && (
        <div className="rise mb-5 flex items-start gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{ok}</span>
        </div>
      )}
    </>
  );
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-white/50 transition hover:text-white"
    >
      <Icon name="left" className="h-3.5 w-3.5" />
      {children}
    </Link>
  );
}

/** Dialog shell driven by a link (works without JavaScript). */
export function Overlay({
  title,
  subtitle,
  backHref,
  children,
  wide = false,
}: {
  title: string;
  subtitle?: string;
  backHref: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-6">
      <Link href={backHref} className="absolute inset-0" aria-label="Cerrar" />
      <div
        className={`scroll-thin relative z-10 max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl border border-white/10 bg-[#0a0e18]/95 p-5 shadow-2xl sm:rounded-3xl ${
          wide ? "sm:max-w-2xl" : "sm:max-w-md"
        }`}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-white/45">{subtitle}</p>}
          </div>
          <Link
            href={backHref}
            className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 bg-white/5 text-white/60 transition hover:text-white"
          >
            <Icon name="close" className="h-4 w-4" />
          </Link>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-white/45">
        {label}
      </span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-white/35">{hint}</span>}
    </label>
  );
}
