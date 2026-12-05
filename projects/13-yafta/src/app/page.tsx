import { AppLink as Link } from "@/components/AppLink";
import { BalanceArea, DonutChart, MonthlyBars } from "@/components/Charts";
import { Icon } from "@/components/Icons";
import { MonthSwitcher } from "@/components/MonthSwitcher";
import { MicroRoast, VerdictCard, VerdictStrip } from "@/components/Sass";
import { TxRow } from "@/components/TxRow";
import { Flash, Panel, PanelHeader, Pill, Progress, SeeMore, StatCard } from "@/components/ui";
import { buildFinancialProfile } from "@/lib/profiler";
import {
  daysElapsedInMonth,
  daysInMonthKey,
  formatMoney,
  formatPercent,
  monthLabel,
  monthRange,
  parseMonthKey,
  shiftMonth,
} from "@/lib/format";
import {
  countRows,
  getAccounts,
  getBalanceTrend,
  getBudgets,
  getCategoryBreakdown,
  getGoalList,
  getMonthSummary,
  getMonthlyTrend,
  getSettings,
  getTransactions,
  getUpcomingRecurring,
} from "@/lib/queries";
import { getViewer } from "@/lib/session";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{
  m?: string;
  ok?: string;
  error?: string;
  bienvenida?: string;
  hola?: string;
  adios?: string;
}>;

function qs(params: Record<string, string | number | null | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== null && value !== undefined && value !== "") search.set(key, String(value));
  }
  const out = search.toString();
  return out ? `?${out}` : "";
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 6) return "Buenas noches";
  if (hour < 13) return "Buenos días";
  if (hour < 20) return "Buenas tardes";
  return "Buenas noches";
}

export default async function DashboardPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const viewer = await getViewer();
  const uid = viewer.userId;
  const month = parseMonthKey(sp.m);
  const { from, to } = monthRange(month);

  const [settings, counts, accounts, summary, prevSummary, trend, balanceTrend, breakdown, budgets, recent, goalList, recurring, profile] =
    await Promise.all([
      getSettings(uid),
      countRows(uid),
      getAccounts(uid),
      getMonthSummary(uid, month),
      getMonthSummary(uid, shiftMonth(month, -1)),
      getMonthlyTrend(uid, month, 7),
      getBalanceTrend(uid, month, 7),
      getCategoryBreakdown(uid, from, to, "expense"),
      getBudgets(uid, month),
      getTransactions(uid, { limit: 7 }),
      getGoalList(uid),
      getUpcomingRecurring(uid, month),
      buildFinancialProfile(uid, month),
    ]);

  const { currency, locale, displayName } = settings;
  const money = (value: number, options?: Parameters<typeof formatMoney>[3]) =>
    formatMoney(value, currency, locale, options);
  const tx = (params: Record<string, string | number | null | undefined>) => `/transacciones${qs(params)}`;

  const totalBalance = accounts.reduce((acc, a) => acc + a.balance, 0);
  const savingsRate = summary.income > 0 ? summary.net / summary.income : 0;
  const expenseDelta =
    prevSummary.expense > 0 ? (summary.expense - prevSummary.expense) / prevSummary.expense : 0;
  const budgetTotal = budgets.reduce((acc, b) => acc + b.amount, 0);
  const budgetSpent = budgets.reduce((acc, b) => acc + b.spent, 0);
  const overspent = budgets.filter((b) => b.spent > b.amount);
  const elapsed = daysElapsedInMonth(month);
  const perDay = elapsed > 0 ? summary.expense / elapsed : 0;
  const projection = perDay * daysInMonthKey(month);
  const isEmpty = counts.transactions === 0;

  return (
    <div className="space-y-6">
      <Flash ok={sp.ok} error={sp.error} />
      {sp.hola === "1" && (
        <Flash ok={`¡Cuenta creada, ${displayName}! Tu contraseña costó 1 GiB de RAM y ~5 s de cómputo. Ya estás fuera de la demo: esto es todo tuyo.`} />
      )}
      {sp.bienvenida === "1" && (
        <Flash ok="Datos de ejemplo cargados: 7 meses de movimientos para que explores yafta." />
      )}
      {sp.adios === "1" && <Flash ok="Tu cuenta y todos sus datos se han eliminado. Has vuelto a la demo." />}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-white/45">
            {greeting()}, {displayName}
            {viewer.isDemo && <span className="ml-2 text-amber-300/80">· modo demo</span>}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Tu dinero, con todo el drama
          </h1>
          <p className="mt-0.5 text-xs text-white/45">
            {profile.archetype.emoji} Diagnóstico: <span className="text-white/75">{profile.archetype.title}</span> ·{" "}
            <Link href={`/juicios?m=${month}`} className="text-rose-300/90 hover:underline">
              Índice de juicio {profile.sassScore}/100 →
            </Link>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <MonthSwitcher month={month} basePath="/" />
          <Link href={tx({ nuevo: 1, m: month })} className="btn btn-primary">
            <Icon name="plus" className="h-4 w-4" />
            Nuevo
          </Link>
        </div>
      </div>

      {profile.verdicts[0] && (
        <VerdictStrip
          verdict={profile.verdicts[0]}
          score={profile.sassScore}
          totalVerdicts={profile.verdicts.length}
          month={month}
        />
      )}

      {isEmpty && (
        <Panel>
          <PanelHeader title="Primeros pasos" subtitle="Cuatro clics y yafta empieza a hacer números por ti" />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { href: accounts[0] ? `/cuentas/${accounts[0].id}` : "/cuentas?nuevo=1", icon: "wallet", title: "Revisa tu cuenta", text: "Ajusta el saldo inicial de tu cuenta principal." },
              { href: tx({ nuevo: 1, m: month }), icon: "plus", title: "Primer movimiento", text: "Apunta un gasto o un ingreso." },
              { href: `/presupuestos?nuevo=1&m=${month}`, icon: "target", title: "Un presupuesto", text: "Ponle límite a una categoría." },
              { href: "/objetivos?nuevo=1", icon: "flag", title: "Un objetivo", text: "Dale un propósito a tu ahorro." },
            ].map((step, index) => (
              <Link key={step.title} href={step.href} className="panel-tight group block p-4 transition hover:-translate-y-0.5 hover:border-white/20">
                <span className="flex items-center gap-2 text-xs font-semibold text-brand-300">
                  <span className="grid h-6 w-6 place-items-center rounded-lg bg-brand-500/20">{index + 1}</span>
                  <Icon name={step.icon} className="h-4 w-4" />
                </span>
                <p className="mt-3 text-sm font-semibold">{step.title}</p>
                <p className="mt-1 text-xs text-white/50">{step.text}</p>
              </Link>
            ))}
          </div>
        </Panel>
      )}

      {/* hero */}
      <Panel href="/cuentas" label="Ver todas las cuentas" className="relative overflow-hidden">
        <div
          className="sheen pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full"
          style={{ background: "radial-gradient(circle, rgba(99,102,241,.35) 0%, rgba(99,102,241,0) 70%)" }}
        />
        <div className="relative flex flex-wrap items-end justify-between gap-8">
          <div>
            <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-white/45">
              Balance total <Icon name="right" className="inline h-3 w-3" />
            </span>
            <p className="num mt-1 text-4xl font-semibold tracking-tight sm:text-5xl">{money(totalBalance)}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-white/50">
              <Pill tone={totalBalance >= 0 ? "good" : "bad"}>{accounts.length} cuentas activas</Pill>
              <Pill tone={expenseDelta <= 0 ? "good" : "warn"}>
                {expenseDelta <= 0 ? "▼" : "▲"} {formatPercent(Math.abs(expenseDelta), locale)} de gastos vs. mes anterior
              </Pill>
            </div>
            <p className="mt-2.5 text-xs italic text-white/55">“{profile.quips.hero}”</p>
          </div>
          <div className="grid w-full max-w-md grid-cols-3 gap-2 text-right sm:w-auto">
            <Link href={tx({ m: month, type: "income" })} className="rounded-xl px-3 py-2 transition hover:bg-white/[0.06]">
              <p className="text-[11px] uppercase tracking-[0.12em] text-white/40">Ingresos</p>
              <p className="num mt-1 text-lg font-semibold text-emerald-300">{money(summary.income, { compact: true })}</p>
            </Link>
            <Link href={tx({ m: month, type: "expense" })} className="rounded-xl px-3 py-2 transition hover:bg-white/[0.06]">
              <p className="text-[11px] uppercase tracking-[0.12em] text-white/40">Gastos</p>
              <p className="num mt-1 text-lg font-semibold text-rose-300">{money(summary.expense, { compact: true })}</p>
            </Link>
            <Link href={`/informes?from=${month}&to=${month}`} className="rounded-xl px-3 py-2 transition hover:bg-white/[0.06]">
              <p className="text-[11px] uppercase tracking-[0.12em] text-white/40">Ahorro</p>
              <p className={`num mt-1 text-lg font-semibold ${summary.net >= 0 ? "text-brand-300" : "text-amber-300"}`}>
                {money(summary.net, { compact: true, sign: true })}
              </p>
            </Link>
          </div>
        </div>
      </Panel>

      {/* stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Tasa de ahorro"
          value={formatPercent(savingsRate, locale)}
          tone={savingsRate >= 0.2 ? "positive" : savingsRate > 0 ? "accent" : "negative"}
          icon="up"
          href={`/informes?from=${shiftMonth(month, -5)}&to=${month}`}
          hint={
            <>
              <span className="block">{summary.income > 0 ? `${money(summary.net)} de ${money(summary.income)}` : "Sin ingresos"}</span>
              <span className="mt-0.5 block italic text-white/60">{profile.quips.savingsRate}</span>
            </>
          }
        />
        <StatCard
          label="Presupuesto del mes"
          value={formatPercent(budgetTotal > 0 ? budgetSpent / budgetTotal : 0, locale)}
          tone={budgetSpent > budgetTotal ? "negative" : "neutral"}
          icon="target"
          href={`/presupuestos?m=${month}`}
          hint={
            <>
              <span className="block">{budgetTotal > 0 ? `${money(budgetSpent)} de ${money(budgetTotal)}` : "Sin presupuestos"}</span>
              <span className="mt-0.5 block italic text-white/60">{profile.quips.budget}</span>
            </>
          }
        />
        <StatCard
          label="Movimientos"
          value={String(summary.count)}
          icon="list"
          href={tx({ m: month })}
          hint={
            <>
              <span className="block">{monthLabel(month, locale)}</span>
              <span className="mt-0.5 block italic text-white/60">{profile.quips.movements}</span>
            </>
          }
        />
        <StatCard
          label="Gasto medio / día"
          value={money(perDay)}
          icon="chart"
          href={`/juicios?m=${month}`}
          hint={
            <>
              <span className="block">{elapsed > 0 ? `Naive: ${money(projection)}/mes` : "Mes futuro"}</span>
              <span className="mt-0.5 block italic text-white/60">{profile.quips.dailyPace}</span>
            </>
          }
        />
      </div>

      {/* top statistical roasts teaser */}
      {profile.verdicts.length > 1 && (
        <div className="grid gap-3 lg:grid-cols-2">
          {profile.verdicts.slice(1, 3).map((v) => (
            <VerdictCard key={v.id} verdict={v} compact />
          ))}
        </div>
      )}

      {/* charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel href="/informes" label="Abrir informes">
          <PanelHeader title="Ingresos vs. gastos" subtitle="Últimos 7 meses" action={<SeeMore href="/informes">Informes →</SeeMore>} />
          <MonthlyBars data={trend} currency={currency} locale={locale} hrefFor={(m, kind) => tx({ m, type: kind })} />
        </Panel>
        <Panel href={`/categorias?m=${month}`} label="Abrir categorías">
          <PanelHeader title="Gasto por categoría" subtitle={monthLabel(month, locale)} action={<SeeMore href={`/categorias?m=${month}`}>Categorías →</SeeMore>} />
          {breakdown.length === 0 ? (
            <p className="py-10 text-center text-sm text-white/40">Todavía no hay gastos registrados en este mes.</p>
          ) : (
            <DonutChart
              slices={breakdown}
              currency={currency}
              locale={locale}
              label="Gasto"
              hrefFor={(slice) => (slice.id ? `/categorias/${slice.id}?m=${month}` : tx({ m: month, type: "expense" }))}
            />
          )}
        </Panel>
      </div>

      {/* balance + budgets */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel href="/cuentas" label="Abrir cuentas" className="lg:col-span-2">
          <PanelHeader title="Evolución del balance" subtitle="Cierre de cada mes, últimos 7" action={<SeeMore href="/cuentas">Cuentas →</SeeMore>} />
          <BalanceArea points={balanceTrend.points} currency={currency} locale={locale} />
        </Panel>
        <Panel href={`/presupuestos?m=${month}`} label="Abrir presupuestos">
          <PanelHeader
            title="Presupuestos"
            subtitle={budgetTotal > 0 ? `${money(budgetSpent)} gastados` : "Crea tu primer límite"}
            action={<SeeMore href={`/presupuestos?m=${month}`} />}
          />
          {budgets.length === 0 ? (
            <p className="text-sm text-white/45">Define límites por categoría para ver aquí tu progreso.</p>
          ) : (
            <ul className="-mx-2 space-y-1">
              {budgets.slice(0, 5).map((budget) => {
                const ratio = budget.amount > 0 ? budget.spent / budget.amount : 0;
                return (
                  <li key={budget.id}>
                    <Link href={`/categorias/${budget.categoryId}?m=${month}`} className="block rounded-xl px-2 py-2 transition hover:bg-white/[0.06]">
                      <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                        <span className="truncate">
                          {budget.categoryIcon} {budget.categoryName}
                        </span>
                        <span className={`num shrink-0 text-xs ${ratio > 1 ? "text-rose-300" : ratio > 0.8 ? "text-amber-300" : "text-white/50"}`}>
                          {money(budget.spent, { compact: true })} / {money(budget.amount, { compact: true })}
                        </span>
                      </div>
                      <Progress value={budget.spent} max={budget.amount} color={budget.categoryColor} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          {overspent.length > 0 && (
            <p className="mt-3 text-xs text-rose-300">
              {overspent.length} categoría{overspent.length > 1 ? "s" : ""} por encima del límite.
            </p>
          )}
        </Panel>
      </div>

      {/* accounts + recent */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel href="/cuentas" label="Abrir cuentas">
          <PanelHeader title="Cuentas" subtitle={profile.quips.accounts} action={<SeeMore href="/cuentas" />} />
          {accounts.length === 0 ? (
            <Link href="/cuentas?nuevo=1" className="btn btn-primary">
              <Icon name="plus" className="h-4 w-4" />
              Crear cuenta
            </Link>
          ) : (
            <ul className="-mx-2 space-y-0.5">
              {accounts.map((account) => (
                <li key={account.id}>
                  <Link href={`/cuentas/${account.id}`} className="group flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-white/[0.06]">
                    <span
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-xl text-xs font-bold"
                      style={{ background: `${account.color}22`, color: account.color }}
                    >
                      {account.name.slice(0, 2).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-white/85">{account.name}</span>
                      <span className="block truncate text-[11px] text-white/40">{account.institution ?? "Sin banco"}</span>
                    </span>
                    <span className={`num text-sm font-semibold ${account.balance < 0 ? "text-rose-300" : "text-white/85"}`}>
                      {money(account.balance)}
                    </span>
                    <Icon name="right" className="h-4 w-4 shrink-0 text-white/20 transition group-hover:translate-x-0.5 group-hover:text-white/60" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel href="/transacciones" label="Abrir movimientos" className="lg:col-span-2">
          <PanelHeader title="Últimos movimientos" subtitle="Toca uno para abrirlo" action={<SeeMore href="/transacciones">Todos →</SeeMore>} />
          {recent.length === 0 ? (
            <div className="flex flex-col items-start gap-3 py-4">
              <p className="text-sm text-white/50">Nada registrado aún.</p>
              <Link href={tx({ nuevo: 1, m: month })} className="btn btn-primary">
                <Icon name="plus" className="h-4 w-4" />
                Añadir movimiento
              </Link>
            </div>
          ) : (
            <ul className="-mx-2 divide-y divide-white/5">
              {recent.map((row) => (
                <TxRow key={row.id} row={row} currency={currency} locale={locale} tag={profile.txTags[row.id]} />
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {/* goals + recurring */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel href="/objetivos" label="Abrir objetivos" className="lg:col-span-2">
          <PanelHeader title="Objetivos de ahorro" subtitle={profile.quips.goals} action={<SeeMore href="/objetivos">Objetivos →</SeeMore>} />
          {goalList.length === 0 ? (
            <p className="text-sm text-white/45">Crea objetivos para darle sentido a tu ahorro.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-3">
              {goalList.map((goal) => {
                const ratio = goal.targetAmount > 0 ? goal.savedAmount / goal.targetAmount : 0;
                return (
                  <Link key={goal.id} href={`/objetivos/${goal.id}`} className="panel-tight block p-3 transition hover:-translate-y-0.5 hover:border-white/20">
                    <p className="truncate text-sm font-medium">{goal.name}</p>
                    <p className="num mt-0.5 text-xs text-white/45">
                      {money(goal.savedAmount, { compact: true })} de {money(goal.targetAmount, { compact: true })}
                    </p>
                    <div className="mt-2">
                      <Progress value={goal.savedAmount} max={goal.targetAmount} color={goal.color} />
                    </div>
                    <p className="num mt-2 text-xs font-semibold" style={{ color: goal.color }}>
                      {formatPercent(ratio, locale)}
                    </p>
                  </Link>
                );
              })}
            </div>
          )}
        </Panel>
        <Panel href={tx({ m: "todo", type: "expense" })} label="Ver todos los gastos">
          <PanelHeader
            title="Gastos recurrentes"
            subtitle={
              recurring.length > 0
                ? `${money(recurring.reduce((acc, r) => acc + r.amount * 12, 0))}/año en piloto automático`
                : "Detectados automáticamente"
            }
          />
          {recurring.length === 0 ? (
            <p className="text-sm text-white/45">Cuando repitas pagos varios meses seguidos aparecerán aquí.</p>
          ) : (
            <>
              <ul className="-mx-2 space-y-0.5">
                {recurring.map((item) => (
                  <li key={`${item.label}-${item.amount}`}>
                    <Link href={tx({ q: item.label, m: "todo" })} className="flex items-center gap-2.5 rounded-xl px-2 py-2 text-sm transition hover:bg-white/[0.06]">
                      <span className="text-base">{item.icon ?? "🔁"}</span>
                      <span className="min-w-0 flex-1 truncate text-white/80">{item.label}</span>
                      <span className="num shrink-0 font-medium text-white/70">{money(item.amount)}</span>
                      <Pill tone="info">{item.hits}/4</Pill>
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="mt-3">
                <MicroRoast
                  emoji="🧛"
                  severity="petty"
                  text={`¿De verdad usas todo esto? Son ${money(recurring.reduce((acc, r) => acc + r.amount, 0))}/mes que desaparecen solos.`}
                  href={`/juicios?m=${month}`}
                />
              </div>
            </>
          )}
        </Panel>
      </div>
    </div>
  );
}
