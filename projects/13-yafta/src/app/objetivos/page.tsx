import { AppLink as Link } from "@/components/AppLink";
import { DeleteButton } from "@/components/DeleteButton";
import { GoalForm } from "@/components/forms";
import { Icon } from "@/components/Icons";
import { MicroRoast, VerdictCard } from "@/components/Sass";
import { GoalModal } from "@/components/GoalModal";
import { EmptyState, Flash, Overlay, Panel, Progress, StatCard } from "@/components/ui";
import { currentMonthKey, formatDate, formatMoney, formatPercent } from "@/lib/format";
import { buildFinancialProfile, roastGoal } from "@/lib/profiler";
import { getAccounts, getGoalList, getSettings } from "@/lib/queries";
import { getViewer } from "@/lib/session";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ nuevo?: string; ok?: string; error?: string; aportar?: string; monto?: string }>;

export default async function GoalsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const uid = (await getViewer()).userId;
  const [settings, goals, profile, accounts] = await Promise.all([
    getSettings(uid),
    getGoalList(uid),
    buildFinancialProfile(uid, currentMonthKey()),
    getAccounts(uid),
  ]);
  const contributing = goals.find((g) => String(g.id) === sp.aportar);
  const presetAmount = sp.monto && Number.isFinite(Number(sp.monto)) && Number(sp.monto) !== 0 ? Number(sp.monto) : null;
  const goalVerdict = profile.verdicts.find((v) => v.domain === "goal");
  const { currency, locale } = settings;
  const money = (value: number) => formatMoney(value, currency, locale);
  const saved = goals.reduce((acc, g) => acc + g.savedAmount, 0);
  const target = goals.reduce((acc, g) => acc + g.targetAmount, 0);
  const done = goals.filter((g) => g.savedAmount >= g.targetAmount).length;

  return (
    <div className="space-y-5">
      <Flash ok={sp.ok} error={sp.error} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Objetivos</h1>
          <p className="mt-1 text-sm text-white/50">Ponle nombre a tu ahorro. Toca un objetivo para ver su plan.</p>
        </div>
        <Link href="/objetivos?nuevo=1" className="btn btn-primary">
          <Icon name="plus" className="h-4 w-4" />
          Nuevo objetivo
        </Link>
      </div>

      {goalVerdict && (
        <VerdictCard verdict={{ ...goalVerdict, href: "/juicios", cta: "Abrir Tribunal" }} compact />
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Ahorrado" value={money(saved)} icon="wallet" tone="accent" />
        <StatCard label="Meta total" value={money(target)} icon="flag" hint={target > 0 ? `${formatPercent(saved / target, locale)} conseguido` : undefined} />
        <StatCard label="Completados" value={`${done} / ${goals.length}`} icon="check" tone={done > 0 ? "positive" : "neutral"} />
      </div>

      {goals.length === 0 ? (
        <EmptyState icon="flag" title="Sin objetivos" description="Un fondo de emergencia, un viaje, un portátil… crea el primero.">
          <Link href="/objetivos?nuevo=1" className="btn btn-primary">
            <Icon name="plus" className="h-4 w-4" />
            Crear objetivo
          </Link>
        </EmptyState>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {goals.map((goal) => {
            const ratio = goal.targetAmount > 0 ? goal.savedAmount / goal.targetAmount : 0;
            return (
              <Panel key={goal.id} href={`/objetivos/${goal.id}`} label={`Abrir ${goal.name}`} className="!p-4">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full" style={{ background: goal.color }} />
                  <h2 className="min-w-0 flex-1 truncate font-semibold">{goal.name}</h2>
                  <span className="num text-sm font-semibold" style={{ color: goal.color }}>
                    {formatPercent(ratio, locale)}
                  </span>
                </div>
                <p className="num mt-3 text-2xl font-semibold">{money(goal.savedAmount)}</p>
                <p className="num text-xs text-white/45">
                  de {money(goal.targetAmount)}
                  {goal.targetDate ? ` · hasta ${formatDate(goal.targetDate, locale, { withYear: true })}` : ""}
                </p>
                <div className="mt-3">
                  <Progress value={goal.savedAmount} max={goal.targetAmount} color={goal.color} />
                </div>
                <div className="mt-2.5">
                  {(() => {
                    const r = roastGoal(goal, profile);
                    return <MicroRoast emoji={r.emoji} text={r.text} severity={r.severity} />;
                  })()}
                </div>
                <div className="mt-3 flex items-center gap-1.5">
                  {[50, 100].map((amount) => (
                    <Link
                      key={amount}
                      href={`/objetivos?aportar=${goal.id}&monto=${amount}`}
                      className="btn btn-ghost !px-2.5 !py-1 !text-[11px]"
                      title={`Aportar ${amount} desde una cuenta`}
                    >
                      +{amount}
                    </Link>
                  ))}
                  <DeleteButton
                    actionUrl="/api/m/goal-delete"
                    fields={{ id: goal.id, back: "/objetivos" }}
                    variant="icon"
                    confirmLabel="¿Borrar?"
                    title={`Eliminar ${goal.name}`}
                    className="ml-auto"
                  />
                </div>
              </Panel>
            );
          })}
        </div>
      )}

      {contributing && (
        <GoalModal
          goal={contributing}
          accounts={accounts}
          amount={presetAmount}
          back="/objetivos"
          currency={currency}
          locale={locale}
        />
      )}

      {sp.nuevo && (
        <Overlay title="Nuevo objetivo" subtitle="Al crearlo irás a su página" backHref="/objetivos">
          <GoalForm back="/objetivos" submitLabel="Crear objetivo" cancelHref="/objetivos" />
        </Overlay>
      )}
    </div>
  );
}
