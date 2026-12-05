import { AppLink as Link } from "@/components/AppLink";
import { DeleteButton } from "@/components/DeleteButton";
import { BudgetForm } from "@/components/forms";
import { Icon } from "@/components/Icons";
import { MonthSwitcher } from "@/components/MonthSwitcher";
import { MicroRoast, VerdictCard } from "@/components/Sass";
import { EmptyState, Flash, Overlay, Panel, PanelHeader, Progress, StatCard } from "@/components/ui";
import { daysElapsedInMonth, daysInMonthKey, formatMoney, formatPercent, monthLabel, parseMonthKey, shiftMonth } from "@/lib/format";
import { buildFinancialProfile, roastBudget } from "@/lib/profiler";
import { getBudgetById, getBudgets, getCategories, getMonthSummary, getPreviousMonthBudgets, getSettings } from "@/lib/queries";
import { getViewer } from "@/lib/session";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ m?: string; nuevo?: string; edit?: string; cat?: string; ok?: string; error?: string }>;

export default async function BudgetsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const uid = (await getViewer()).userId;
  const month = parseMonthKey(sp.m);
  const backPath = `/presupuestos?m=${month}`;

  const [settings, budgets, categories, summary, previous, editing, profile] = await Promise.all([
    getSettings(uid),
    getBudgets(uid, month),
    getCategories(uid),
    getMonthSummary(uid, month),
    getPreviousMonthBudgets(uid, month),
    sp.edit ? getBudgetById(uid, Number(sp.edit)) : Promise.resolve(null),
    buildFinancialProfile(uid, month),
  ]);
  const budgetVerdict = profile.verdicts.find((v) => v.domain === "budget");
  const { currency, locale } = settings;
  const money = (value: number) => formatMoney(value, currency, locale);

  const totalBudget = budgets.reduce((acc, b) => acc + b.amount, 0);
  const totalSpent = budgets.reduce((acc, b) => acc + b.spent, 0);
  const remaining = totalBudget - totalSpent;
  const daysInMonth = daysInMonthKey(month);
  const elapsed = daysElapsedInMonth(month);
  const daysLeft = Math.max(daysInMonth - elapsed, 0);
  const perDay = daysLeft > 0 ? remaining / daysLeft : remaining;
  const dailyPace = elapsed > 0 ? summary.expense / elapsed : 0;
  const budgeted = new Set(budgets.map((b) => b.categoryId));
  const unbudgeted = categories.filter((c) => c.kind === "expense" && !budgeted.has(c.id));
  const showOverlay = Boolean(sp.nuevo) || Boolean(editing);

  return (
    <div className="space-y-5">
      <Flash ok={sp.ok} error={sp.error} />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Presupuestos</h1>
          <p className="mt-1 text-sm text-white/50">Límites mensuales por categoría · toca uno para ver la categoría a fondo</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MonthSwitcher month={month} basePath="/presupuestos" />
          <form method="post" action="/api/m/budget-copy">
            <input type="hidden" name="month" value={month} />
            <input type="hidden" name="back" value={backPath} />
            <button type="submit" className="btn btn-ghost" disabled={previous.length === 0}>
              <Icon name="copy" className="h-4 w-4" />
              Copiar {monthLabel(shiftMonth(month, -1), locale)}
            </button>
          </form>
          <Link href={`/presupuestos?nuevo=1&m=${month}`} className="btn btn-primary">
            <Icon name="plus" className="h-4 w-4" />
            Nuevo límite
          </Link>
        </div>
      </div>

      {budgetVerdict && (
        <VerdictCard verdict={{ ...budgetVerdict, href: `/juicios?m=${month}`, cta: "Abrir Tribunal" }} compact />
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Presupuestado" value={money(totalBudget)} icon="target" />
        <StatCard
          label="Gastado"
          value={money(totalSpent)}
          icon="chart"
          tone={totalSpent > totalBudget ? "negative" : "neutral"}
          href={`/transacciones?m=${month}&type=expense`}
          hint={totalBudget > 0 ? `${formatPercent(totalSpent / totalBudget, locale)} del total` : undefined}
        />
        <StatCard
          label="Disponible"
          value={money(remaining)}
          icon="wallet"
          tone={remaining >= 0 ? "positive" : "negative"}
          hint={daysLeft > 0 ? `${money(perDay)} al día durante ${daysLeft} días` : "Mes cerrado"}
        />
        <StatCard
          label="Ritmo actual"
          value={money(dailyPace)}
          icon="bolt"
          tone="accent"
          href={`/informes?from=${month}&to=${month}`}
          hint="Gasto medio por día hasta hoy"
        />
      </div>

      <Panel>
        <PanelHeader title="Progreso por categoría" subtitle={budgets.length > 0 ? `${budgets.length} categorías con límite` : "Empieza añadiendo un límite"} />
        {budgets.length === 0 ? (
          <EmptyState icon="target" title="Sin presupuestos este mes" description="Define cuánto quieres gastar en cada categoría y yafta te avisará cuando te acerques al límite.">
            {previous.length > 0 ? (
              <form method="post" action="/api/m/budget-copy">
                <input type="hidden" name="month" value={month} />
                <input type="hidden" name="back" value={backPath} />
                <button type="submit" className="btn btn-primary">
                  <Icon name="copy" className="h-4 w-4" />
                  Copiar del mes anterior
                </button>
              </form>
            ) : (
              <Link href={`/presupuestos?nuevo=1&m=${month}`} className="btn btn-primary">
                <Icon name="plus" className="h-4 w-4" />
                Crear el primero
              </Link>
            )}
          </EmptyState>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {budgets.map((budget) => {
              const ratio = budget.amount > 0 ? budget.spent / budget.amount : 0;
              const left = budget.amount - budget.spent;
              return (
                <li key={budget.id}>
                  <Panel href={`/categorias/${budget.categoryId}?m=${month}`} label={`Abrir ${budget.categoryName}`} className="!p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-lg">{budget.categoryIcon}</span>
                      <span className="font-medium">{budget.categoryName}</span>
                      <div className="ml-auto flex items-center gap-1">
                        <Link
                          href={`/presupuestos?edit=${budget.id}&m=${month}`}
                          title="Editar límite"
                          className="grid h-7 w-7 place-items-center rounded-lg text-white/45 transition hover:bg-white/10 hover:text-white"
                        >
                          <Icon name="edit" className="h-3.5 w-3.5" />
                        </Link>
                        <DeleteButton actionUrl="/api/m/budget-delete" fields={{ id: budget.id, back: backPath }} variant="icon" confirmLabel="¿Quitar?" title="Eliminar presupuesto" />
                      </div>
                    </div>
                    <div className="mt-2.5">
                      <Progress value={budget.spent} max={budget.amount} color={budget.categoryColor} height="h-2.5" />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-xs">
                      <span className="num text-white/45">
                        {money(budget.spent)} de {money(budget.amount)}
                      </span>
                      <span className={`num font-medium ${left < 0 ? "text-rose-300" : ratio > 0.8 ? "text-amber-300" : "text-emerald-300"}`}>
                        {left < 0 ? `${money(-left)} por encima` : `${money(left)} libres`}
                      </span>
                    </div>
                    <div className="mt-2.5">
                      {(() => {
                        const r = roastBudget(budget, profile);
                        return <MicroRoast emoji={r.emoji} text={r.text} severity={r.severity} />;
                      })()}
                    </div>
                  </Panel>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      {unbudgeted.length > 0 && (
        <Panel>
          <PanelHeader title="Categorías sin presupuesto" subtitle="Añade un límite rápido" />
          <div className="flex flex-wrap gap-2">
            {unbudgeted.map((category) => (
              <Link key={category.id} href={`/presupuestos?nuevo=1&m=${month}&cat=${category.id}`} className="btn btn-ghost">
                <span>{category.icon}</span>
                {category.name}
                <Icon name="plus" className="h-3.5 w-3.5" />
              </Link>
            ))}
          </div>
        </Panel>
      )}

      {showOverlay && (
        <Overlay title={editing ? "Editar presupuesto" : "Nuevo presupuesto"} subtitle="Si la categoría ya tiene límite ese mes, se actualiza" backHref={backPath}>
          <BudgetForm
            categories={categories}
            month={month}
            back={backPath}
            prefillCategoryId={sp.cat ? Number(sp.cat) : null}
            initial={editing ? { id: editing.id, categoryId: editing.categoryId, month: editing.month, amount: Number(editing.amount) } : undefined}
            cancelHref={backPath}
          />
        </Overlay>
      )}
    </div>
  );
}
