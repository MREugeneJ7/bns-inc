export const ACCOUNT_TYPES = [
  { value: "checking", label: "Cuenta corriente" },
  { value: "savings", label: "Ahorros" },
  { value: "credit", label: "Tarjeta de crédito" },
  { value: "cash", label: "Efectivo" },
  { value: "investment", label: "Inversión" },
] as const;

export const TRANSACTION_TYPES = [
  { value: "expense", label: "Gasto" },
  { value: "income", label: "Ingreso" },
  { value: "transfer", label: "Transferencia" },
] as const;

export function accountTypeLabel(type: string) {
  return ACCOUNT_TYPES.find((t) => t.value === type)?.label ?? type;
}

export function transactionTypeLabel(type: string) {
  return TRANSACTION_TYPES.find((t) => t.value === type)?.label ?? type;
}

export function formatMoney(
  value: number | string | null | undefined,
  currency = "EUR",
  locale = "es-ES",
  options: { compact?: boolean; sign?: boolean; decimals?: number } = {},
) {
  const amount = typeof value === "string" ? Number(value) : (value ?? 0);
  const safe = Number.isFinite(amount) ? amount : 0;
  let formatter: Intl.NumberFormat;
  try {
    formatter = new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      notation: options.compact ? "compact" : "standard",
      minimumFractionDigits: options.compact ? 0 : (options.decimals ?? 2),
      maximumFractionDigits: options.compact ? 1 : (options.decimals ?? 2),
    });
  } catch {
    formatter = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });
  }
  const out = formatter.format(safe);
  if (options.sign && safe > 0) return `+${out}`;
  return out;
}

export function formatPercent(value: number, locale = "es-ES") {
  return new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatNumber(value: number, locale = "es-ES") {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value);
}

/** `2026-02` */
export function monthKey(date: Date | string) {
  if (typeof date === "string") return date.slice(0, 7);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function currentMonthKey() {
  return monthKey(new Date());
}

/** Parses `YYYY-MM`, never throws. Falls back to the current month. */
export function parseMonthKey(value: string | undefined | null) {
  if (value && /^\d{4}-\d{2}$/.test(value)) return value;
  return currentMonthKey();
}

export function shiftMonth(key: string, delta: number) {
  const [year, month] = key.split("-").map(Number);
  const d = new Date(Date.UTC(year, month - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function monthRange(key: string) {
  const [year, month] = key.split("-").map(Number);
  const from = `${year}-${String(month).padStart(2, "0")}-01`;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const to = `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  return { from, to };
}

export function monthLabel(key: string, locale = "es-ES") {
  const [year, month] = key.split("-").map(Number);
  const d = new Date(Date.UTC(year, month - 1, 1));
  const label = new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function monthShortLabel(key: string, locale = "es-ES") {
  const [year, month] = key.split("-").map(Number);
  const d = new Date(Date.UTC(year, month - 1, 1));
  return new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }).format(d);
}

/** Last `count` month keys ending at `endKey`, oldest first. */
export function lastMonths(endKey: string, count: number) {
  return Array.from({ length: count }, (_, i) => shiftMonth(endKey, i - (count - 1)));
}

export function daysInMonthKey(key: string) {
  const [year, month] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Days of `key` already lived: whole month for past months, 0 for future ones. */
export function daysElapsedInMonth(key: string, today = new Date()) {
  const current = monthKey(today);
  if (key < current) return daysInMonthKey(key);
  if (key > current) return 0;
  return today.getDate();
}

/** Whole calendar months from today until `dateISO` (negative when in the past). */
export function monthsUntil(dateISO: string, today = new Date()) {
  const [year, month] = dateISO.split("-").map(Number);
  return (year - today.getFullYear()) * 12 + (month - (today.getMonth() + 1));
}

export function isISODate(value: string | null | undefined): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function formatDate(
  value: string | Date,
  locale = "es-ES",
  opts: { withYear?: boolean } = {},
) {
  const d = typeof value === "string" ? new Date(`${value.slice(0, 10)}T00:00:00Z`) : value;
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: opts.withYear ? "numeric" : undefined,
    timeZone: "UTC",
  }).format(d);
}

export function formatLongDate(value: string, locale = "es-ES") {
  const d = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  const label = new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function formatRelativeDay(value: string, locale = "es-ES", today = new Date()) {
  const target = Date.parse(`${value.slice(0, 10)}T00:00:00Z`);
  const base = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const diff = Math.round((target - base) / (1000 * 60 * 60 * 24));
  if (diff === 0) return "Hoy";
  if (diff === -1) return "Ayer";
  if (diff === 1) return "Mañana";
  return formatDate(value, locale);
}

export function todayISO() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate(),
  ).padStart(2, "0")}`;
}

export function parseAmount(input: FormDataEntryValue | null | undefined) {
  if (typeof input !== "string") return null;
  const cleaned = input.trim().replace(/\s/g, "").replace(",", ".");
  if (!cleaned) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

export function formatKiB(kib: number) {
  if (kib >= 1_048_576) return `${+(kib / 1_048_576).toFixed(2)} GiB`;
  if (kib >= 1024) return `${Math.round(kib / 1024)} MiB`;
  return `${kib} KiB`;
}

export function round2(value: number) {
  return Math.round(value * 100) / 100;
}

export function clamp(value: number, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value));
}

export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}
