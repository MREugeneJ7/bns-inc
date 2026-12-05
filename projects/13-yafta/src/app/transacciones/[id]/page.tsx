import { AppLink as Link } from "@/components/AppLink";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { DeleteButton } from "@/components/DeleteButton";
import { TransactionForm } from "@/components/forms";
import { Icon } from "@/components/Icons";
import { VerdictCard } from "@/components/Sass";
import { TxRow } from "@/components/TxRow";
import { BackLink, Flash, Panel, PanelHeader, Pill } from "@/components/ui";
import { formatLongDate, formatMoney, formatNumber, formatPercent, monthLabel, transactionTypeLabel } from "@/lib/format";
import { buildFinancialProfile, roastTransaction } from "@/lib/profiler";
import { getAccounts, getCategories, getSettings, getSimilarTransactions, getTransaction } from "@/lib/queries";
import { getViewer } from "@/lib/session";
import { fmtZ } from "@/lib/stats";

export const dynamic = "force-dynamic";

function InfoCard({
  href,
  label,
  value,
  sub,
  dot,
}: {
  href?: string;
  label: string;
  value: ReactNode;
  sub?: string;
  dot?: string | null;
}) {
  const body = (
    <>
      <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-white/40">{label}</p>
      <p className="mt-1 flex items-center gap-2 truncate text-sm font-semibold text-white/90">
        {dot && <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: dot }} />}
        {value}
      </p>
      {sub && <p className="mt-0.5 truncate text-xs text-white/40">{sub}</p>}
      {href && (
        <span className="mt-2 inline-flex items-center gap-1 text-[11px] text-white/30 transition group-hover:text-brand-300">
          Abrir <Icon name="right" className="h-3 w-3" />
        </span>
      )}
    </>
  );
  return href ? (
    <Link href={href} className="panel-tight group block p-3.5 transition hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.05]">
      {body}
    </Link>
  ) : (
    <div className="panel-tight p-3.5">{body}</div>
  );
}

export default async function TransactionDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const [{ id: rawId }, sp] = await Promise.all([params, searchParams]);
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const uid = (await getViewer()).userId;

  const [settings, tx, accounts, categories] = await Promise.all([
    getSettings(uid),
    getTransaction(uid, id),
    getAccounts(uid, { includeArchived: true }),
    getCategories(uid),
  ]);
  if (!tx) notFound();
  const month = tx.date.slice(0, 7);
  const [similar, profile] = await Promise.all([
    getSimilarTransactions(uid, tx),
    buildFinancialProfile(uid, month),
  ]);
  const forensics = roastTransaction(tx, profile);

  const { currency, locale } = settings;
  const money = (value: number) => formatMoney(value, currency, locale);
  const listPath = `/transacciones?m=${month}`;
  const selfPath = `/transacciones/${tx.id}`;
  const isTransfer = tx.type === "transfer";
  const tone = tx.type === "income" ? "text-emerald-300" : tx.type === "expense" ? "text-rose-200" : "text-indigo-300";
  const sign = tx.type === "income" ? "+" : tx.type === "expense" ? "−" : "";
  const color = tx.categoryColor ?? (isTransfer ? "#818cf8" : "#64748b");

  return (
    <div className="space-y-5">
      <BackLink href={listPath}>Movimientos de {monthLabel(month, locale)}</BackLink>
      <Flash ok={sp.ok} error={sp.error} />

      <Panel className="relative overflow-hidden">
        <div
          className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full opacity-60"
          style={{ background: `radial-gradient(circle, ${color}55 0%, transparent 70%)` }}
        />
        <div className="relative flex flex-wrap items-center gap-4">
          <span
            className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-2xl"
            style={{ background: `${color}22`, boxShadow: `inset 0 0 0 1px ${color}55` }}
          >
            {isTransfer ? "🔁" : (tx.categoryIcon ?? "❔")}
          </span>
          <div className="min-w-0 flex-1">
            <Pill tone={tx.type === "income" ? "good" : tx.type === "expense" ? "bad" : "info"}>
              {transactionTypeLabel(tx.type)}
            </Pill>
            <h1 className="mt-1 truncate text-2xl font-semibold tracking-tight sm:text-3xl">{tx.description || "Movimiento"}</h1>
            <p className="text-sm text-white/50">{formatLongDate(tx.date, locale)}</p>
          </div>
          <p className={`num text-3xl font-semibold tracking-tight sm:text-4xl ${tone}`}>
            {sign}
            {money(tx.amount)}
          </p>
        </div>
        <div className="relative mt-5 flex flex-wrap items-center gap-2">
          <form method="post" action="/api/m/transaction-duplicate">
            <input type="hidden" name="id" value={tx.id} />
            <input type="hidden" name="back" value={selfPath} />
            <button type="submit" className="btn btn-ghost">
              <Icon name="copy" className="h-4 w-4" />
              Duplicar con fecha de hoy
            </button>
          </form>
          <a href="#editar" className="btn btn-ghost">
            <Icon name="edit" className="h-4 w-4" />
            Editar
          </a>
          <DeleteButton
            actionUrl="/api/m/transaction-delete"
            fields={{ id: tx.id, back: listPath }}
            label="Eliminar movimiento"
            confirmLabel="¿Seguro? Eliminar para siempre"
          />
        </div>
      </Panel>

      {/* Forensic verdicts */}
      <section className="space-y-3">
        {forensics.verdicts.map((v) => (
          <VerdictCard key={v.id} verdict={{ ...v, href: `/juicios?m=${month}`, cta: "Abrir Tribunal completo" }} />
        ))}
        {tx.type === "expense" && profile.tickets.n >= 2 && (
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            <div className="panel-tight p-3">
              <dt className="text-[10px] uppercase tracking-[0.14em] text-white/40">Percentil</dt>
              <dd className="num mt-1 font-mono text-base font-semibold text-white">
                {forensics.percentile !== null ? `P${Math.round(forensics.percentile)}` : "—"}
              </dd>
            </div>
            <div className="panel-tight p-3">
              <dt className="text-[10px] uppercase tracking-[0.14em] text-white/40">z-score global</dt>
              <dd className={`num mt-1 font-mono text-base font-semibold ${forensics.globalZ !== null && forensics.globalZ >= 1.5 ? "text-rose-300" : "text-white"}`}>
                {fmtZ(forensics.globalZ)}
              </dd>
            </div>
            <div className="panel-tight p-3">
              <dt className="text-[10px] uppercase tracking-[0.14em] text-white/40">z-mod (MAD)</dt>
              <dd className={`num mt-1 font-mono text-base font-semibold ${forensics.globalModZ !== null && forensics.globalModZ >= 3.5 ? "text-amber-300" : "text-white"}`}>
                {fmtZ(forensics.globalModZ)}
              </dd>
            </div>
            <div className="panel-tight p-3">
              <dt className="text-[10px] uppercase tracking-[0.14em] text-white/40">% del ingreso</dt>
              <dd className="num mt-1 font-mono text-base font-semibold text-white">
                {forensics.shareOfIncome !== null ? formatPercent(forensics.shareOfIncome, locale) : "—"}
              </dd>
            </div>
            <div className="panel-tight p-3">
              <dt className="text-[10px] uppercase tracking-[0.14em] text-white/40">Distancia base</dt>
              <dd className={`num mt-1 font-mono text-base font-semibold ${forensics.isAway ? "text-rose-300" : "text-white"}`}>
                {forensics.distanceKm !== null
                  ? `${formatNumber(forensics.distanceKm, locale)} km`
                  : tx.location
                    ? tx.location
                    : "sin GPS"}
              </dd>
            </div>
          </dl>
        )}
      </section>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <InfoCard
          href={`/cuentas/${tx.accountId}?m=${month}`}
          label={isTransfer ? "Desde la cuenta" : "Cuenta"}
          value={tx.accountName}
          dot={tx.accountColor}
          sub="Ver la cuenta"
        />
        {isTransfer ? (
          tx.goalId ? (
            <InfoCard
              href={`/objetivos/${tx.goalId}`}
              label={tx.goalFlow === "out" ? "Desde el objetivo" : "Hacia el objetivo"}
              value={tx.goalName ?? "Objetivo eliminado"}
              sub="Ver el objetivo"
            />
          ) : (
            <InfoCard
              href={tx.transferAccountId ? `/cuentas/${tx.transferAccountId}?m=${month}` : undefined}
              label="Hacia la cuenta"
              value={tx.transferAccountName ?? "Cuenta eliminada"}
            />
          )
        ) : (
          <InfoCard
            href={tx.categoryId ? `/categorias/${tx.categoryId}?m=${month}` : undefined}
            label="Categoría"
            value={tx.categoryName ? `${tx.categoryIcon ?? ""} ${tx.categoryName}` : "Sin categoría"}
            dot={tx.categoryColor}
          />
        )}
        <InfoCard
          href={tx.merchant ? `/transacciones?q=${encodeURIComponent(tx.merchant)}&m=todo` : undefined}
          label="Comercio / emisor"
          value={tx.merchant ?? "—"}
          sub={tx.merchant ? "Todo lo de este comercio" : undefined}
        />
        <InfoCard
          href={tx.location ? `/transacciones?q=${encodeURIComponent(tx.location)}&m=todo` : "#editar"}
          label="Ubicación"
          value={tx.location ? `📍 ${tx.location}` : "Sin ciudad"}
          sub={
            forensics.isAway
              ? forensics.distanceKm !== null
                ? `A ${formatNumber(forensics.distanceKm, locale)} km de ${profile.geo.homeName}`
                : `Fuera de ${profile.geo.homeName}`
              : tx.location
                ? "Ver gastos aquí"
                : "Añádela abajo"
          }
        />
        <InfoCard
          href={`/transacciones?desde=${tx.date}&hasta=${tx.date}`}
          label="Ese día"
          value={formatLongDate(tx.date, locale).split(",")[0]}
          sub="Ver todo lo de ese día"
        />
      </div>

      {tx.notes && (
        <Panel>
          <PanelHeader title="Notas" />
          <p className="whitespace-pre-wrap text-sm text-white/75">{tx.notes}</p>
        </Panel>
      )}

      <div className="grid gap-4 lg:grid-cols-5">
        <Panel id="editar" className="lg:col-span-3">
          <PanelHeader title="Editar movimiento" subtitle="Los cambios se guardan aquí mismo" />
          <TransactionForm
            accounts={accounts}
            categories={categories}
            back={selfPath}
            submitLabel="Guardar cambios"
            initial={{
              id: tx.id,
              type: tx.type,
              amount: tx.amount,
              date: tx.date.slice(0, 10),
              accountId: tx.accountId,
              transferAccountId: tx.transferAccountId,
              categoryId: tx.categoryId,
              description: tx.description,
              merchant: tx.merchant,
              location: tx.location,
              notes: tx.notes,
            }}
          />
        </Panel>
        <Panel className="lg:col-span-2">
          <PanelHeader title="Parecidos" subtitle="Mismo comercio o concepto" />
          {similar.length === 0 ? (
            <p className="text-sm text-white/45">Es un movimiento único. Un copo de nieve financiero. ❄️</p>
          ) : (
            <ul className="-mx-2 divide-y divide-white/5">
              {similar.map((row) => (
                <TxRow key={row.id} row={row} currency={currency} locale={locale} />
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
