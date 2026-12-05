import { notFound } from "next/navigation";
import { ProgressRing } from "@/components/Charts";
import { DeleteButton } from "@/components/DeleteButton";
import { GoalForm } from "@/components/forms";
import { GoalModal } from "@/components/GoalModal";
import { MicroRoast } from "@/components/Sass";
import { BackLink, Field, Flash, Panel, PanelHeader, Pill, StatCard } from "@/components/ui";
import { currentMonthKey, formatLongDate, formatMoney, formatPercent, monthsUntil, shiftMonth } from "@/lib/format";
import { buildFinancialProfile, roastGoal } from "@/lib/profiler";
import { getAccounts, getGoal, getMonthSummary, getSettings } from "@/lib/queries";
import { AppLink as Link } from "@/components/AppLink";
import { getViewer } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function GoalDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string; aportar?: string; monto?: string }>;
}) {
  const [{ id: rawId }, sp] = await Promise.all([params, searchParams]);
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const uid = (await getViewer()).userId;
  const [settings, goal, lastMonth, profile, accounts] = await Promise.all([
    getSettings(uid),
    getGoal(uid, id),
    getMonthSummary(uid, shiftMonth(currentMonthKey(), -1)),
    buildFinancialProfile(uid, currentMonthKey()),
    getAccounts(uid),
  ]);
  const presetAmount = sp.monto && Number.isFinite(Number(sp.monto)) && Number(sp.monto) !== 0 ? Number(sp.monto) : null;
  const modalOpen = sp.aportar === "1";
  if (!goal) notFound();
  const gRoast = roastGoal(goal, profile);

  const { currency, locale } = settings;
  const money = (value: number) => formatMoney(value, currency, locale);
  const selfPath = `/objetivos/${id}`;
  const ratio = goal.targetAmount > 0 ? goal.savedAmount / goal.targetAmount : 0;
  const remaining = Math.max(goal.targetAmount - goal.savedAmount, 0);
  const months = goal.targetDate ? monthsUntil(goal.targetDate) : null;
  const perMonth = months !== null ? remaining / Math.max(months, 1) : null;
  const pace = lastMonth.net > 0 ? lastMonth.net : 0;
  const monthsAtPace = pace > 0 ? Math.ceil(remaining / pace) : null;

  return (
    <div className="space-y-5">
      <BackLink href="/objetivos">Todos los objetivos</BackLink>
      <Flash ok={sp.ok} error={sp.error} />

      <section className="panel relative overflow-hidden p-6">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-70" style={{ background: `radial-gradient(circle, ${goal.color}40 0%, transparent 70%)` }} />
        <div className="relative flex flex-wrap items-center gap-6">
          <ProgressRing ratio={ratio} color={goal.color}>
            <span className="num text-2xl font-semibold">{formatPercent(Math.min(ratio, 9.99), locale)}</span>
            <span className="text-[10px] uppercase tracking-[0.16em] text-white/40">conseguido</span>
          </ProgressRing>
          <div className="min-w-0 flex-1">
            {ratio >= 1 ? <Pill tone="good">¡Completado! 🎉</Pill> : <Pill tone="info">En marcha</Pill>}
            <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{goal.name}</h1>
            <p className="num mt-1 text-lg text-white/70">
              {money(goal.savedAmount)} <span className="text-white/40">de {money(goal.targetAmount)}</span>
            </p>
            {goal.targetDate && <p className="mt-1 text-sm text-white/45">Fecha límite: {formatLongDate(goal.targetDate, locale)}</p>}
            <div className="mt-3 max-w-xl">
              <MicroRoast emoji={gRoast.emoji} text={gRoast.text} severity={gRoast.severity} href="/juicios" />
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Te falta" value={money(remaining)} icon="flag" tone={remaining === 0 ? "positive" : "neutral"} />
        <StatCard
          label="Necesitas al mes"
          value={perMonth !== null ? money(perMonth) : "—"}
          icon="calendar"
          tone="accent"
          hint={months !== null ? (months > 0 ? `${months} meses hasta la fecha límite` : "La fecha límite ya pasó") : "Sin fecha límite"}
        />
        <StatCard
          label="A tu ritmo actual"
          value={monthsAtPace !== null ? `${monthsAtPace} meses` : "—"}
          icon="bolt"
          href="/informes"
          hint={pace > 0 ? `Ahorraste ${money(pace)} el mes pasado` : "El mes pasado no hubo ahorro neto"}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Panel className="lg:col-span-2">
          <PanelHeader title="Aportar o retirar" subtitle="Siempre desde una cuenta, o desde «fuera de yafta»" />
          <div className="mb-4 flex flex-wrap gap-2">
            {[25, 50, 100, 250, 500].map((amount) => (
              <Link key={amount} href={`/objetivos/${goal.id}?aportar=1&monto=${amount}`} className="btn btn-ghost">
                +{amount}
              </Link>
            ))}
            <Link href={`/objetivos/${goal.id}?aportar=1&monto=-50`} className="btn btn-ghost" title="Retirar 50 hacia una cuenta">
              −50
            </Link>
          </div>
          <form method="get" action={selfPath.split("?")[0]} className="flex items-end gap-2">
            <input type="hidden" name="aportar" value="1" />
            <div className="flex-1">
              <Field label="Importe">
                <input name="monto" type="number" step="0.01" required placeholder="ej. 120 o -40" className="field num" />
              </Field>
            </div>
            <button type="submit" className="btn btn-primary">
              Elegir cuenta
            </button>
          </form>
        </Panel>
        <Panel className="lg:col-span-3">
          <PanelHeader title="Editar objetivo" />
          <GoalForm
            back={selfPath}
            submitLabel="Guardar cambios"
            initial={{ id: goal.id, name: goal.name, targetAmount: goal.targetAmount, savedAmount: goal.savedAmount, targetDate: goal.targetDate, color: goal.color }}
          />
          <div className="mt-5 border-t border-white/8 pt-4">
            <DeleteButton actionUrl="/api/m/goal-delete" fields={{ id: goal.id, back: "/objetivos" }} label="Eliminar objetivo" confirmLabel="¿Seguro? Eliminar objetivo" />
          </div>
        </Panel>
      </div>
      {modalOpen && (
        <GoalModal
          goal={goal}
          accounts={accounts}
          amount={presetAmount}
          back={`/objetivos/${goal.id}`}
          currency={settings.currency}
          locale={settings.locale}
        />
      )}
    </div>
  );
}
