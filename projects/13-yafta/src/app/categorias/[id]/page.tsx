import { AppLink as Link } from "@/components/AppLink";
import { notFound } from "next/navigation";
import { SeriesBars } from "@/components/Charts";
import { DeleteButton } from "@/components/DeleteButton";
import { BudgetForm, CategoryForm } from "@/components/forms";
import { Icon } from "@/components/Icons";
import { MonthSwitcher } from "@/components/MonthSwitcher";
import { MicroRoast } from "@/components/Sass";
import { TxRow } from "@/components/TxRow";
import { BackLink, Flash, Panel, PanelHeader, Pill, Progress, SeeMore, StatCard } from "@/components/ui";
import { formatMoney, formatPercent, monthLabel, monthRange, parseMonthKey, shiftMonth } from "@/lib/format";
import { buildFinancialProfile } from "@/lib/profiler";
import { fmtZ } from "@/lib/stats";
import {
  getBudgetForCategory,
  getCategoryById,
  getCategoryStats,
  getMonthlyTrend,
  getSettings,
  getTopMerchants,
  getTransactions,
} from "@/lib/queries";
import { getViewer } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function CategoryDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ m?: string; ok?: string; error?: string }>;
}) {
  const [{ id: rawId }, sp] = await Promise.all([params, searchParams]);
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const uid = (await getViewer()).userId;
  const month = parseMonthKey(sp.m);
  const { to } = monthRange(month);
  const sixMonthsFrom = monthRange(shiftMonth(month, -5)).from;

  const [settings, category, stats, budget, trend, merchants, list, profile] = await Promise.all([
    getSettings(uid),
    getCategoryById(uid, id),
    getCategoryStats(uid, id, month),
    getBudgetForCategory(uid, id, month),
    getMonthlyTrend(uid, month, 6, { categoryId: id }),
    getTopMerchants(uid, sixMonthsFrom, to, 5, { categoryId: id }),
    getTransactions(uid, { month, categoryId: id, limit: 80 }),
    buildFinancialProfile(uid, month),
  ]);
  if (!category) notFound();
  const catBase = profile.concentration.categories.find((c) => c.id === id);

  const { currency, locale } = settings;
  const money = (value: number, options?: Parameters<typeof formatMoney>[3]) => formatMoney(value, currency, locale, options);
  const isExpense = category.kind === "expense";
  const selfPath = `/categorias/${id}?m=${month}`;
  const txBase = `/transacciones?cat=${id}`;
  const series = trend.map((p) => ({ month: p.month, value: isExpense ? p.expense : p.income }));
  const delta = stats.prevTotal > 0 ? (stats.total - stats.prevTotal) / stats.prevTotal : 0;
  const ratio = budget && budget.amount > 0 ? budget.spent / budget.amount : 0;

  return (
    <div className="space-y-5">
      <BackLink href={`/categorias?m=${month}`}>Todas las categorías</BackLink>
      <Flash ok={sp.ok} error={sp.error} />

      <section className="panel relative overflow-hidden p-5">
        <div
          className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full opacity-70"
          style={{ background: `radial-gradient(circle, ${category.color}45 0%, transparent 70%)` }}
        />
        <div className="relative flex flex-wrap items-center gap-4">
          <span
            className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl text-3xl"
            style={{ background: `${category.color}22`, boxShadow: `inset 0 0 0 1px ${category.color}55` }}
          >
            {category.icon}
          </span>
          <div className="min-w-0 flex-1">
            <Pill tone={isExpense ? "bad" : "good"}>{isExpense ? "Gasto" : "Ingreso"}</Pill>
            <h1 className="mt-1 truncate text-2xl font-semibold tracking-tight sm:text-3xl">{category.name}</h1>
            <p className="text-sm text-white/50">{monthLabel(month, locale)}</p>
          </div>
          <div className="text-right">
            <p className={`num text-4xl font-semibold tracking-tight ${isExpense ? "text-rose-200" : "text-emerald-300"}`}>
              {money(stats.total)}
            </p>
            {stats.prevTotal > 0 && (
              <p className={`text-xs ${isExpense === delta > 0 ? "text-rose-300" : "text-emerald-300"}`}>
                {delta > 0 ? "▲" : "▼"} {formatPercent(Math.abs(delta), locale)} vs. {monthLabel(shiftMonth(month, -1), locale)}
              </p>
            )}
          </div>
        </div>
        {catBase && (
          <div className="relative mt-4">
            <MicroRoast
              emoji={catBase.z !== null && catBase.z >= 1.5 ? "🔥" : "📊"}
              severity={catBase.severity}
              text={`${catBase.quip}${catBase.histMonths >= 2 ? ` (μ = ${money(catBase.histMean)} ± ${money(catBase.histStd)}, z = ${fmtZ(catBase.z)}, mediana ticket = ${money(catBase.ticketMedian)})` : ""}`}
              href={`/juicios?m=${month}`}
            />
          </div>
        )}
        <div className="relative mt-4 flex flex-wrap items-center gap-2">
          <Link href={`/transacciones?nuevo=1&cat=${id}&type=${category.kind}&m=${month}`} className="btn btn-primary">
            <Icon name="plus" className="h-4 w-4" />
            Movimiento en esta categoría
          </Link>
          <a href="#editar" className="btn btn-ghost">
            <Icon name="edit" className="h-4 w-4" />
            Editar
          </a>
          <MonthSwitcher month={month} basePath={`/categorias/${id}`} />
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Este mes" value={money(stats.total)} icon="chart" href={`${txBase}&m=${month}`} hint={`${stats.count} movimientos`} />
        <StatCard label="Ticket medio" value={money(stats.count > 0 ? stats.total / stats.count : 0)} icon="tag" href={`${txBase}&m=${month}`} />
        <StatCard label="Mes anterior" value={money(stats.prevTotal)} icon="calendar" href={`/categorias/${id}?m=${shiftMonth(month, -1)}`} />
        <StatCard label="Histórico" value={money(stats.allTime)} icon="list" href={`${txBase}&m=todo`} hint={`${stats.allCount} movimientos en total`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Panel href={`${txBase}&m=todo`} label="Ver todo el historial de la categoría" className="lg:col-span-3">
          <PanelHeader title="Últimos 6 meses" subtitle="Toca una barra para ver ese mes" />
          <SeriesBars data={series} color={category.color} currency={currency} locale={locale} hrefFor={(m) => `/categorias/${id}?m=${m}`} />
        </Panel>

        {isExpense ? (
          <Panel className="lg:col-span-2">
            <PanelHeader
              title="Presupuesto"
              subtitle={monthLabel(month, locale)}
              action={<SeeMore href={`/presupuestos?m=${month}`}>Todos →</SeeMore>}
            />
            {budget ? (
              <div className="mb-4">
                <div className="mb-1.5 flex items-baseline justify-between text-sm">
                  <span className="num font-semibold">{money(budget.spent)}</span>
                  <span className="num text-white/50">de {money(budget.amount)}</span>
                </div>
                <Progress value={budget.spent} max={budget.amount} color={category.color} height="h-3" />
                <p className={`mt-2 text-xs ${ratio > 1 ? "text-rose-300" : ratio > 0.8 ? "text-amber-300" : "text-emerald-300"}`}>
                  {ratio > 1
                    ? `Te has pasado ${money(budget.spent - budget.amount)}`
                    : `Te quedan ${money(budget.amount - budget.spent)} (${formatPercent(1 - ratio, locale)})`}
                </p>
              </div>
            ) : (
              <p className="mb-4 text-sm text-white/50">Sin límite este mes. Ponle uno:</p>
            )}
            <BudgetForm
              categories={[]}
              fixedCategoryId={id}
              month={month}
              back={selfPath}
              initial={budget ? { id: budget.id, categoryId: id, month, amount: budget.amount } : undefined}
              submitLabel={budget ? "Actualizar límite" : "Crear límite"}
            />
            {budget && (
              <div className="mt-3">
                <DeleteButton actionUrl="/api/m/budget-delete" fields={{ id: budget.id, back: selfPath }} label="Quitar límite" confirmLabel="¿Seguro? Quitar límite" />
              </div>
            )}
          </Panel>
        ) : (
          <Panel className="lg:col-span-2">
            <PanelHeader title="Ingresos" subtitle="Las categorías de ingreso no llevan presupuesto" />
            <p className="text-sm text-white/55">
              Llevas <b className="text-emerald-300">{money(stats.allTime)}</b> ingresados en esta categoría desde{" "}
              {stats.firstDate ? monthLabel(stats.firstDate.slice(0, 7), locale) : "siempre"}.
            </p>
          </Panel>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Panel href={`${txBase}&m=${month}`} label="Ver movimientos del mes" className="lg:col-span-3">
          <PanelHeader title="Movimientos" subtitle={`${list.length} en ${monthLabel(month, locale)}`} action={<SeeMore href={`${txBase}&m=${month}`}>Filtrar →</SeeMore>} />
          {list.length === 0 ? (
            <p className="py-6 text-center text-sm text-white/40">Nada en esta categoría este mes.</p>
          ) : (
            <ul className="-mx-2 divide-y divide-white/5">
              {list.map((row) => (
                <TxRow key={row.id} row={row} currency={currency} locale={locale} tag={profile.txTags[row.id]} />
              ))}
            </ul>
          )}
        </Panel>
        <Panel className="lg:col-span-2">
          <PanelHeader title="Dónde" subtitle="Top comercios, últimos 6 meses" />
          {merchants.length === 0 ? (
            <p className="text-sm text-white/40">Sin comercios registrados.</p>
          ) : (
            <ul className="-mx-2 space-y-0.5">
              {merchants.map((merchant, index) => (
                <li key={merchant.merchant}>
                  <Link
                    href={`/transacciones?q=${encodeURIComponent(merchant.merchant)}&cat=${id}&m=todo`}
                    className="flex items-center gap-2 rounded-xl px-2 py-2 text-sm transition hover:bg-white/[0.06]"
                  >
                    <span className="num w-4 text-white/35">{index + 1}</span>
                    <span className="min-w-0 flex-1 truncate">{merchant.merchant}</span>
                    <span className="num text-white/80">{money(merchant.total)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Panel id="editar" className="lg:col-span-3">
          <PanelHeader title="Editar categoría" />
          <CategoryForm
            back={selfPath}
            submitLabel="Guardar cambios"
            initial={{ id: category.id, name: category.name, kind: category.kind, icon: category.icon, color: category.color }}
          />
        </Panel>
        <Panel className="lg:col-span-2">
          <PanelHeader title="Zona peligrosa" />
          <p className="mb-3 text-xs text-white/45">
            Sus <b className="text-white/70">{stats.allCount} movimientos</b> no se borran: quedarán sin categoría. Sus
            presupuestos sí se eliminan.
          </p>
          <DeleteButton
            actionUrl="/api/m/category-delete"
            fields={{ id: category.id, back: `/categorias?m=${month}` }}
            label="Eliminar categoría"
            confirmLabel="¿Seguro? Eliminar categoría"
            className="w-full [&>button]:w-full"
          />
        </Panel>
      </div>
    </div>
  );
}
