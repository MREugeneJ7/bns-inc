import { AppLink as Link } from "@/components/AppLink";
import { DeleteButton } from "./DeleteButton";
import { Icon } from "./Icons";
import { formatMoney, formatRelativeDay } from "@/lib/format";
import type { TxTag } from "@/lib/profiler";
import type { TransactionRow } from "@/lib/queries";

const TYPE_STYLE: Record<string, { sign: string; className: string }> = {
  income: { sign: "+", className: "text-emerald-300" },
  expense: { sign: "−", className: "text-rose-200" },
  transfer: { sign: "", className: "text-indigo-300" },
};

const TAG_STYLE: Record<TxTag["tone"], string> = {
  nuclear: "border-rose-400/35 bg-rose-500/18 text-rose-200",
  spicy: "border-amber-400/35 bg-amber-500/16 text-amber-200",
  petty: "border-fuchsia-400/30 bg-fuchsia-500/14 text-fuchsia-200",
  suspicious: "border-cyan-400/30 bg-cyan-500/14 text-cyan-200",
};

/** A whole-row link to the transaction page, with optional inline actions & sass tag. */
export function TxRow({
  row,
  currency,
  locale,
  showActions = false,
  backPath = "/transacciones",
  tag,
}: {
  row: TransactionRow;
  currency: string;
  locale: string;
  showActions?: boolean;
  backPath?: string;
  tag?: TxTag;
}) {
  const style = TYPE_STYLE[row.type] ?? TYPE_STYLE.expense;
  const isTransfer = row.type === "transfer";
  const color = row.categoryColor ?? (isTransfer ? "#818cf8" : "#64748b");
  return (
    <li className="group relative flex items-center gap-3 rounded-xl px-2 py-2.5 transition hover:bg-white/[0.05]">
      <Link
        href={`/transacciones/${row.id}`}
        aria-label={`Abrir «${row.description || "Movimiento"}»`}
        className="absolute inset-0 z-0 rounded-xl focus-visible:outline-2 focus-visible:outline-indigo-400"
      />
      <span
        className="pointer-events-none relative z-10 grid h-9 w-9 shrink-0 place-items-center rounded-xl text-base"
        style={{ background: `${color}22`, boxShadow: `inset 0 0 0 1px ${color}40` }}
      >
        {isTransfer ? "🔁" : (row.categoryIcon ?? "❔")}
      </span>
      <div className="pointer-events-none relative z-10 min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-medium text-white/90">{row.description || "Movimiento"}</p>
          {tag && (
            <span
              title={tag.title}
              className={`num pointer-events-auto hidden shrink-0 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold sm:inline-flex ${TAG_STYLE[tag.tone]}`}
            >
              {tag.label}
            </span>
          )}
        </div>
        <p className="truncate text-xs text-white/45">
          {row.goalId
            ? `${row.accountName} ${row.goalFlow === "out" ? "←" : "→"} Objetivo «${row.goalName ?? "eliminado"}»`
            : isTransfer
            ? `${row.accountName} → ${row.transferAccountName ?? "cuenta eliminada"}`
            : `${row.categoryName ?? "Sin categoría"}${row.merchant ? ` · ${row.merchant}` : ""}${row.location ? ` · 📍 ${row.location}` : ""} · ${row.accountName}`}
        </p>
      </div>
      <div className="pointer-events-none relative z-10 shrink-0 text-right">
        <p className={`num text-sm font-semibold ${style.className}`}>
          {style.sign}
          {formatMoney(row.amount, currency, locale)}
        </p>
        <p className="num text-[11px] text-white/40">{formatRelativeDay(row.date, locale)}</p>
      </div>
      {showActions ? (
        <div className="relative z-20 flex shrink-0 items-center gap-0.5">
          <form method="post" action="/api/m/transaction-duplicate">
            <input type="hidden" name="id" value={row.id} />
            <input type="hidden" name="back" value={backPath} />
            <button
              type="submit"
              title="Duplicar con fecha de hoy"
              aria-label="Duplicar con fecha de hoy"
              className="grid h-7 w-7 place-items-center rounded-lg text-white/45 transition hover:bg-white/10 hover:text-white"
            >
              <Icon name="copy" className="h-3.5 w-3.5" />
            </button>
          </form>
          <DeleteButton
            actionUrl="/api/m/transaction-delete"
            fields={{ id: row.id, back: backPath }}
            variant="icon"
            confirmLabel="¿Borrar?"
            title="Eliminar movimiento"
          />
        </div>
      ) : (
        <Icon
          name="right"
          className="pointer-events-none relative z-10 h-4 w-4 shrink-0 text-white/20 transition group-hover:translate-x-0.5 group-hover:text-white/60"
        />
      )}
    </li>
  );
}
