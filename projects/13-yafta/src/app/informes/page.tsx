import { AppLink as Link } from "@/components/AppLink";
import { BalanceArea, DailyBars, DonutChart, ShareBar } from "@/components/Charts";
import { Icon } from "@/components/Icons";
import { VerdictStrip } from "@/components/Sass";
import { EmptyState, Flash, Panel, PanelHeader, Progress, StatCard } from "@/components/ui";
import { currentMonthKey, formatDate, formatMoney, formatPercent, monthLabel, monthRange, shiftMonth } from "@/lib/format";
import { buildFinancialProfile } from "@/lib/profiler";
import {
  getBalanceTrend,
  getCategoryBreakdown,
  getDailySpend,
  getSettings,
  getTopMerchants,
  getTransactions,
  sumTransactions,
} from "@/lib/queries";
import { getViewer } from "@/lib/session";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ from?: string; to?: string; ok?: string; error?: string }>;

function monthsBetween(from: string, to: string) {
  const [y1, m1] = from.split("-").map(Number);
  const [y2, m2] = to.split("-").map(Number);
  return Math.max(1, Math.min(24, (y2 - y1) * 12 + (m2 - m1) + 1));
}

export default async function ReportsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const uid = (await getViewer()).userId;

  const defaultTo = currentMonthKey();
  let toMonth = /^\d{4}-\d{2}$/.test(sp.to ?? "") ? (sp.to as string) : defaultTo;
  let fromMonth = /^\d{4}-\d{2}$/.test(sp.from ?? "") ? (sp.from as string) : shiftMonth(defaultTo, -5);
  if (fromMonth > toMonth) [fromMonth, toMonth] = [toMonth, fromMonth];
  const range = monthsBetween(fromMonth, toMonth);
  fromMonth = shiftMonth(toMonth, -(range - 1));
  const rangeFrom = monthRange(fromMonth).from;
  const rangeTo = monthRange(toMonth).to;
  const txRange = `desde=${rangeFrom}&hasta=${rangeTo}`;

  const [settings, totals, balance, breakdown, incomeBreakdown, merchants, daily, bigExpenses, profile] = await Promise.all([
    getSettings(uid),
    sumTransactions(uid, { from: rangeFrom, to: rangeTo }),
    getBalanceTrend(uid, toMonth, range),
    getCategoryBreakdown(uid, rangeFrom, rangeTo, "expense"),
    getCategoryBreakdown(uid, rangeFrom, rangeTo, "income"),
    getTopMerchants(uid, rangeFrom, rangeTo, 6),
    getDailySpend(uid, toMonth),
    getTransactions(uid, { from: rangeFrom, to: rangeTo, type: "expense", limit: 5, sort: "amount" }),
    buildFinancialProfile(uid, toMonth),
  ]);
  const { currency, locale } = settings;
  const money = (value: number, options?: Parameters<typeof formatMoney>[3]) => formatMoney(value, currency, locale, options);

  const net = totals.income - totals.expense;
  const savingsRate = totals.income > 0 ? net / totals.income : 0;
  const avgExpenseMonth = totals.expense / range;
  const worstDay = [...daily].sort((a, b) => b.total - a.total)[0];
  const names = Array.from(new Set([...breakdown.map((b) => b.name), ...incomeBreakdown.map((b) => b.name)]));

  if (totals.count === 0) {
    return (
      <div className="space-y-5">
        <Flash ok={sp.ok} error={sp.error} />
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Informes</h1>
        <EmptyState icon="chart" title="Sin datos para analizar" description="Registra movimientos y vuelve aquí para ver tendencias, categorías y hábitos de gasto.">
          <Link href="/transacciones?nuevo=1" className="btn btn-primary">
            Añadir movimiento
          </Link>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Flash ok={sp.ok} error={sp.error} />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Informes</h1>
          <p className="mt-1 text-sm text-white/50">
            {monthLabel(fromMonth, locale)} → {monthLabel(toMonth, locale)} · {range} {range === 1 ? "mes" : "meses"}
          </p>
        </div>
        <Panel className="!p-3">
          <form method="get" className="flex flex-wrap items-center gap-2">
            <input type="month" name="from" defaultValue={fromMonth} className="field w-auto" aria-label="Desde" />
            <span className="text-white/35">→</span>
            <input type="month" name="to" defaultValue={toMonth} className="field w-auto" aria-label="Hasta" />
            <button type="submit" className="btn btn-primary">
              <Icon name="calendar" className="h-4 w-4" />
              Aplicar
            </button>
            <Link href="/informes" className="btn btn-ghost">
              Últimos 6 meses
            </Link>
          </form>
        </Panel>
      </div>

      {profile.verdicts[0] && (
        <VerdictStrip
          verdict={profile.verdicts[0]}
          score={profile.sassScore}
          totalVerdicts={profile.verdicts.length}
          month={toMonth}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Ingresos" value={money(totals.income)} icon="up" tone="positive" href={`/transacciones?${txRange}&type=income`} />
        <StatCard label="Gastos" value={money(totals.expense)} icon="down" tone="negative" href={`/transacciones?${txRange}&type=expense`} hint={`${money(avgExpenseMonth)} de media al mes`} />
        <StatCard label="Ahorro acumulado" value={money(net, { sign: true })} icon="wallet" tone={net >= 0 ? "accent" : "negative"} href="/cuentas" />
        <StatCard
          label="Tasa de ahorro"
          value={formatPercent(savingsRate, locale)}
          icon="spark"
          tone={savingsRate >= 0.2 ? "positive" : savingsRate > 0 ? "accent" : "negative"}
          href="/objetivos"
          hint="Objetivo recomendado: 20%"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel href="/cuentas" label="Abrir cuentas" className="lg:col-span-2">
          <PanelHeader title="Balance por mes" subtitle="Evolución del patrimonio en el rango" />
          <BalanceArea points={balance.points} currency={currency} locale={locale} id="reportsArea" />
        </Panel>
        <Panel href={`/transacciones?m=${toMonth}&type=expense`} label="Ver gastos del mes">
          <PanelHeader title="Gasto diario" subtitle={`${monthLabel(toMonth, locale)} · toca un día`} />
          <DailyBars days={daily} locale={locale} currency={currency} hrefFor={(day) => `/transacciones?desde=${day}&hasta=${day}&type=expense`} />
          <ul className="mt-4 space-y-2 text-sm">
            <li className="flex justify-between">
              <span className="text-white/50">Día más caro</span>
              {worstDay && worstDay.total > 0 ? (
                <Link href={`/transacciones?desde=${worstDay.day}&hasta=${worstDay.day}`} className="num hover:underline">
                  {formatDate(worstDay.day, locale)} · {money(worstDay.total)}
                </Link>
              ) : (
                <span>—</span>
              )}
            </li>
            <li className="flex justify-between">
              <span className="text-white/50">Gasto mayor</span>
              {bigExpenses[0] ? (
                <Link href={`/transacciones/${bigExpenses[0].id}`} className="num hover:underline">
                  {money(bigExpenses[0].amount)}
                </Link>
              ) : (
                <span>—</span>
              )}
            </li>
            <li className="flex justify-between">
              <span className="text-white/50">Movimientos</span>
              <span className="num">{totals.count}</span>
            </li>
          </ul>
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel href="/categorias" label="Abrir categorías">
          <PanelHeader title="Reparto del gasto" subtitle="Por categoría en el rango · toca una" />
          {breakdown.length === 0 ? (
            <p className="text-sm text-white/40">Sin gastos en el rango seleccionado.</p>
          ) : (
            <>
              <ShareBar slices={breakdown} />
              <div className="mt-4">
                <DonutChart
                  slices={breakdown}
                  currency={currency}
                  locale={locale}
                  label="Gasto"
                  hrefFor={(slice) => (slice.id ? `/categorias/${slice.id}?m=${toMonth}` : `/transacciones?${txRange}&type=expense`)}
                />
              </div>
            </>
          )}
        </Panel>
        <div className="space-y-4">
          <Panel>
            <PanelHeader title="Top comercios" subtitle="Dónde se va tu dinero" />
            {merchants.length === 0 ? (
              <p className="text-sm text-white/40">Sin comercios repetidos.</p>
            ) : (
              <ul className="-mx-2 space-y-1">
                {merchants.map((merchant, index) => (
                  <li key={merchant.merchant}>
                    <Link
                      href={`/transacciones?q=${encodeURIComponent(merchant.merchant)}&${txRange}&type=expense`}
                      className="block rounded-xl px-2 py-1.5 transition hover:bg-white/[0.06]"
                    >
                      <div className="mb-1 flex items-center gap-2 text-sm">
                        <span className="num w-4 text-white/35">{index + 1}</span>
                        <span className="min-w-0 flex-1 truncate">{merchant.merchant}</span>
                        <span className="num text-white/80">{money(merchant.total)}</span>
                      </div>
                      <Progress value={merchant.total} max={merchants[0]?.total ?? merchant.total} color="#818cf8" height="h-1.5" />
                      <p className="num mt-1 text-[11px] text-white/35">
                        {merchant.count} compras · {money(merchant.total / merchant.count)} de media
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel>
            <PanelHeader title="Los 5 gastos más grandes" subtitle="En el rango seleccionado" />
            <ul className="-mx-2 space-y-0.5 text-sm">
              {bigExpenses.map((row) => (
                <li key={row.id}>
                  <Link href={`/transacciones/${row.id}`} className="flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-white/[0.06]">
                    <span className="text-base">{row.categoryIcon ?? "💸"}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-white/85">{row.description || "Movimiento"}</span>
                      <span className="num block text-[11px] text-white/40">
                        {formatDate(row.date, locale, { withYear: true })} · {row.accountName}
                      </span>
                    </span>
                    <span className="num font-semibold text-rose-200">{money(row.amount)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>

      <Panel>
        <PanelHeader title="Detalle por categoría" subtitle="Toca una fila para abrir la categoría" />
        <div className="scroll-thin overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-[0.12em] text-white/40">
                <th className="pb-2 font-medium">Categoría</th>
                <th className="pb-2 font-medium">Movs.</th>
                <th className="pb-2 text-right font-medium">Gasto</th>
                <th className="pb-2 text-right font-medium">Ingreso</th>
                <th className="pb-2 text-right font-medium">% gasto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {names.map((name) => {
                const expense = breakdown.find((b) => b.name === name);
                const income = incomeBreakdown.find((b) => b.name === name);
                const id = expense?.id ?? income?.id ?? null;
                const href = id ? `/categorias/${id}?m=${toMonth}` : `/transacciones?${txRange}`;
                return (
                  <tr key={name} className="group relative transition hover:bg-white/[0.04]">
                    <td className="py-2.5">
                      <Link href={href} className="flex items-center gap-2 after:absolute after:inset-0">
                        <span>{expense?.icon ?? income?.icon ?? "•"}</span>
                        <span className="text-white/85 group-hover:underline">{name}</span>
                      </Link>
                    </td>
                    <td className="num py-2.5 text-white/50">{(expense?.count ?? 0) + (income?.count ?? 0)}</td>
                    <td className="num py-2.5 text-right text-rose-200">{expense ? money(expense.total) : "—"}</td>
                    <td className="num py-2.5 text-right text-emerald-300">{income ? money(income.total) : "—"}</td>
                    <td className="num py-2.5 text-right text-white/60">{expense ? formatPercent(expense.share, locale) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
