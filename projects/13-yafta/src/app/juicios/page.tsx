import { AppLink as Link } from "@/components/AppLink";
import { Icon } from "@/components/Icons";
import { MonthSwitcher } from "@/components/MonthSwitcher";
import {
  BenfordChart,
  DistributionPlot,
  MicroRoast,
  SassGauge,
  VerdictCard,
  WeekdayBars,
  severityLabel,
} from "@/components/Sass";
import { EmptyState, Flash, Panel, PanelHeader, Pill, Progress, SeeMore, StatCard } from "@/components/ui";
import {
  formatDate,
  formatMoney,
  formatNumber,
  formatPercent,
  monthLabel,
  parseMonthKey,
} from "@/lib/format";
import { buildFinancialProfile, roastGoal, type Severity } from "@/lib/profiler";
import { getGoalList } from "@/lib/queries";
import { getViewer } from "@/lib/session";
import { fmtZ } from "@/lib/stats";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ m?: string; sev?: string; ok?: string; error?: string }>;

const SEVERITIES: Array<{ key: Severity | "all"; label: string }> = [
  { key: "all", label: "Todos" },
  { key: "nuclear", label: "Críticos" },
  { key: "spicy", label: "Picantes" },
  { key: "petty", label: "Mezquinos" },
  { key: "suspicious", label: "Sospechosos" },
];

export default async function TribunalPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const uid = (await getViewer()).userId;
  const month = parseMonthKey(sp.m);
  const sevFilter: Severity | "all" =
    sp.sev === "nuclear" || sp.sev === "spicy" || sp.sev === "petty" || sp.sev === "suspicious"
      ? sp.sev
      : "all";

  const [profile, goals] = await Promise.all([buildFinancialProfile(uid, month), getGoalList(uid)]);
  const { currency, locale } = profile;
  const fm = (v: number, opts?: Parameters<typeof formatMoney>[3]) => formatMoney(v, currency, locale, opts);
  const fp = (v: number) => formatPercent(v, locale);

  const visibleVerdicts =
    sevFilter === "all"
      ? profile.verdicts
      : profile.verdicts.filter((v) => v.severity === sevFilter);

  const countsBySev: Record<Severity, number> = {
    nuclear: profile.verdicts.filter((v) => v.severity === "nuclear").length,
    spicy: profile.verdicts.filter((v) => v.severity === "spicy").length,
    petty: profile.verdicts.filter((v) => v.severity === "petty").length,
    suspicious: profile.verdicts.filter((v) => v.severity === "suspicious").length,
  };

  return (
    <div className="space-y-6">
      <Flash ok={sp.ok} error={sp.error} />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-rose-300/85">
            Perfilado intensivo · cero utilidad terapéutica
          </p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight sm:text-3xl">
            Tribunal financiero
          </h1>
          <p className="mt-1 text-sm text-white/50">
            Juzgando cada desviación estándar con datos duros en {monthLabel(month, locale)} ·{" "}
            <span className="num font-mono text-white/65">n = {profile.sample.totalTx}</span> movimientos analizados
          </p>
          <p className="mt-2 text-xs italic text-rose-200/80">
            {profile.voice.snap} <b className="not-italic">{profile.voice.name}:</b>{" "}
            {profile.voice.intro[profile.sassScore % profile.voice.intro.length]}{" "}
            <span className="text-white/40">({profile.voice.tagline})</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MonthSwitcher month={month} basePath="/juicios" keep={{ sev: sevFilter === "all" ? null : sevFilter }} />
          <Link href={`/transacciones?nuevo=1&m=${month}`} className="btn btn-primary">
            <Icon name="plus" className="h-4 w-4" />
            Confesar gasto
          </Link>
        </div>
      </div>

      {/* Archetype hero */}
      <section className="panel relative overflow-hidden p-6">
        <div
          className="sheen pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(244,63,94,.26) 0%, rgba(168,85,247,.16) 45%, transparent 72%)",
          }}
        />
        <div className="relative flex flex-wrap items-center gap-6">
          <SassGauge score={profile.sassScore} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone={profile.sassScore >= 70 ? "bad" : profile.sassScore >= 45 ? "warn" : "info"}>
                {profile.archetype.emoji} {profile.archetype.badge}
              </Pill>
              <span className="num font-mono text-xs text-white/45">
                {profile.verdicts.length} veredicto{profile.verdicts.length === 1 ? "" : "s"} ·{" "}
                {countsBySev.nuclear} crítico{countsBySev.nuclear === 1 ? "" : "s"}
              </span>
            </div>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              {profile.archetype.title}
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-white/65">{profile.archetype.subtitle}</p>
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              <span className="num rounded-lg border border-white/10 bg-black/35 px-2.5 py-1 font-mono text-white/75">
                μ mensual: {fm(profile.monthly.histExpenseMean)} ± {fm(profile.monthly.histExpenseStd)}
              </span>
              <span className="num rounded-lg border border-white/10 bg-black/35 px-2.5 py-1 font-mono text-white/75">
                {profile.sample.isPartialMonth
                  ? `z MTD (d1–${profile.sample.elapsedDays}): ${fmtZ(profile.monthly.mtdZ)}`
                  : `z mes: ${fmtZ(profile.monthly.expenseZ)}`}
              </span>
              <span className="num rounded-lg border border-white/10 bg-black/35 px-2.5 py-1 font-mono text-white/75">
                HHI: {formatNumber(profile.concentration.hhi, locale)}/10.000
              </span>
              <span className="num rounded-lg border border-white/10 bg-black/35 px-2.5 py-1 font-mono text-white/75">
                Gini tickets: {profile.tickets.gini.toFixed(2).replace(".", ",")}
              </span>
              {profile.geo.homeName && (
                <span className="num rounded-lg border border-white/10 bg-black/35 px-2.5 py-1 font-mono text-white/75">
                  📍 base: {profile.geo.homeName} ({fp(profile.geo.homeShare)})
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Hard-data baseline KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="€/cuenta activa"
          value={fm(profile.balances.netWorthPerAccount)}
          icon="wallet"
          tone={profile.balances.activeAccounts >= 4 && profile.balances.netWorthPerAccount < 10000 ? "negative" : "accent"}
          href="/cuentas"
          hint={`${profile.balances.activeAccounts} cuentas para ${fm(profile.balances.netWorth)}`}
        />
        <StatCard
          label="Outliers Tukey"
          value={String(profile.tickets.outliers.length)}
          icon="flame"
          tone={profile.tickets.outliers.length >= 5 ? "negative" : "warn"}
          href={`/transacciones?m=todo&type=expense`}
          hint={`Valla Q3 + 1,5·IQR = ${fm(profile.tickets.upperFence)}`}
        />
        <StatCard
          label="Fuera de tu hábitat"
          value={fm(profile.geo.totalAwaySpend)}
          icon="pin"
          tone={profile.geo.trips.length > 0 ? "negative" : "neutral"}
          href="#viajes"
          hint={
            profile.geo.farthestTrip?.distanceKm
              ? `${profile.geo.trips.length} cargos · récord ${formatNumber(profile.geo.farthestTrip.distanceKm, locale)} km`
              : `${profile.geo.trips.length} cargos lejos de casa`
          }
        />
        <StatCard
          label="Deriva mensual (OLS)"
          value={fm(profile.monthly.driftPerMonth, { sign: true })}
          icon="chart"
          tone={profile.monthly.driftPerMonth > 25 ? "negative" : profile.monthly.driftPerMonth < -25 ? "positive" : "neutral"}
          href="/informes"
          hint={`Pendiente en ${profile.sample.historicalMonths} meses cerrados`}
        />
      </div>

      {/* Verdict feed */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold tracking-tight">Cargos imputados</h2>
            <p className="text-xs text-white/45">
              Cada veredicto incluye su prueba matemática exacta. Toca cualquiera para ir al delito.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SEVERITIES.map((item) => {
              const count =
                item.key === "all" ? profile.verdicts.length : countsBySev[item.key];
              const active = sevFilter === item.key;
              return (
                <Link
                  key={item.key}
                  href={item.key === "all" ? `/juicios?m=${month}` : `/juicios?m=${month}&sev=${item.key}`}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                    active
                      ? "border-brand-400/60 bg-brand-500/20 text-white"
                      : "border-white/10 bg-white/5 text-white/60 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {item.label} <span className="num ml-1 opacity-70">{count}</span>
                </Link>
              );
            })}
          </div>
        </div>

        {visibleVerdicts.length === 0 ? (
          <EmptyState
            icon="eye"
            title="Nada en este nivel de severidad"
            description="No te emociones: cambia el filtro a «Todos» para leer el resto de tu expediente."
          >
            <Link href={`/juicios?m=${month}`} className="btn btn-ghost">
              Ver todos los veredictos
            </Link>
          </EmptyState>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {visibleVerdicts.map((v) => (
              <VerdictCard key={v.id} verdict={v} />
            ))}
          </div>
        )}
      </section>

      {/* Ticket distribution + Outliers */}
      {profile.tickets.n >= 3 && (
        <Panel>
          <PanelHeader
            title="Distribución de tus tickets y valla de Tukey"
            subtitle={`n = ${profile.tickets.n} gastos · μ = ${fm(profile.tickets.mean)} ± ${fm(profile.tickets.std)} · MAD = ${fm(profile.tickets.mad)} · Gini = ${profile.tickets.gini.toFixed(2)}`}
            action={<SeeMore href="/transacciones?m=todo&type=expense">Ver todos →</SeeMore>}
          />
          <DistributionPlot
            min={profile.tickets.min}
            q1={profile.tickets.q1}
            median={profile.tickets.median}
            q3={profile.tickets.q3}
            p90={profile.tickets.p90}
            upperFence={profile.tickets.upperFence}
            max={profile.tickets.max}
            outliers={profile.tickets.outliers}
            currency={currency}
            locale={locale}
          />
          {profile.tickets.outliers.length > 0 && (
            <div className="mt-4 border-t border-white/8 pt-4">
              <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.14em] text-white/45">
                Hall of Shame · mayores desviaciones (toca para abrir)
              </p>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {profile.tickets.outliers.slice(0, 6).map((dot) => (
                  <Link
                    key={dot.id}
                    href={`/transacciones/${dot.id}`}
                    className="panel-tight flex items-center gap-3 p-2.5 transition hover:border-rose-400/40 hover:bg-rose-500/8"
                  >
                    <span className="text-lg">{dot.categoryIcon ?? "💸"}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold text-white/90">
                        {dot.description}
                      </span>
                      <span className="num block font-mono text-[10px] text-white/45">
                        {formatDate(dot.date, locale, { withYear: true })} · {fmtZ(dot.z)} · P{Math.round(dot.percentile)}
                      </span>
                    </span>
                    <span className="num shrink-0 text-xs font-bold text-rose-300">
                      {fm(dot.amount)}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </Panel>
      )}

      {/* Geographic radar */}
      <Panel id="viajes">
        <PanelHeader
          title="Radar de excursiones no autorizadas"
          subtitle={
            profile.geo.homeName
              ? `Hábitat natural (${profile.geo.homeSource === "manual" ? "fijado en ajustes" : "inferido por centroide mediano"}): ${profile.geo.homeName}${profile.geo.homeLat !== null ? ` · ${profile.geo.homeLat.toFixed(2)}°, ${profile.geo.homeLon?.toFixed(2)}°` : ""} · P80 = ${profile.geo.radiusP80Km} km`
              : "Añade la ciudad a tus gastos o fija tu ciudad base en Ajustes para activar el radar Haversine"
          }
          action={<SeeMore href="/ajustes">Cambiar ciudad base →</SeeMore>}
        />
        {profile.geo.trips.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm text-white/50">
            <span>
              {profile.geo.locatedExpenseCount === 0
                ? "0 gastos con ubicación física. Prueba a añadir un gasto en «Tokio» o «Ibiza» para ver cómo salta la alarma."
                : `100% de tus ${profile.geo.locatedExpenseCount} gastos físicos están en ${profile.geo.homeName}. Qué vida tan sedentaria.`}
            </span>
            <Link href={`/transacciones?nuevo=1&m=${month}`} className="btn btn-ghost">
              <Icon name="plus" className="h-4 w-4" />
              Apuntar gasto con ciudad
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3 text-xs text-white/60">
              <Pill tone="bad">✈️ ¿Cómo coño te pudiste permitir esto?</Pill>
              <span className="num font-mono">
                {profile.geo.trips.length} cargos fuera de {profile.geo.homeName} · {fm(profile.geo.totalAwaySpend)} ({fp(profile.geo.awayShare)} de tu gasto total)
              </span>
            </div>
            <ul className="-mx-2 divide-y divide-white/5">
              {profile.geo.trips.slice(0, 10).map((trip) => {
                const maxKm = Math.max(1, profile.geo.farthestTrip?.distanceKm ?? 100);
                return (
                  <li key={trip.txId}>
                    <Link
                      href={`/transacciones/${trip.txId}`}
                      className="block rounded-xl px-2 py-2.5 transition hover:bg-white/[0.05]"
                    >
                      <div className="flex flex-wrap items-center gap-3 text-sm">
                        <span className="text-base">{trip.categoryIcon ?? "✈️"}</span>
                        <span className="min-w-0 flex-1">
                          <span className="font-medium text-white/90">{trip.location}</span>
                          <span className="text-white/45">
                            {" "}· {trip.description}
                            {trip.merchant ? ` (${trip.merchant})` : ""}
                          </span>
                        </span>
                        <span className="num rounded-lg border border-rose-400/30 bg-rose-500/12 px-2 py-0.5 font-mono text-[11px] text-rose-200">
                          {trip.distanceKm !== null
                            ? `${formatNumber(trip.distanceKm, locale)} km`
                            : "otra ciudad"}
                        </span>
                        <span className="num text-xs text-white/40">
                          {formatDate(trip.date, locale, { withYear: true })}
                        </span>
                        <span className="num w-24 text-right font-semibold text-rose-200">
                          {fm(trip.amount)}
                        </span>
                      </div>
                      {trip.distanceKm !== null && (
                        <div className="mt-1.5 pl-8">
                          <Progress value={trip.distanceKm} max={maxKm} color="#fb7185" height="h-1" />
                        </div>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </Panel>

      {/* What "outside your zone" actually means */}
      <Panel id="zona">
        <PanelHeader
          title="¿Qué significa «estar fuera de tu zona común»?"
          subtitle="No es un número inventado: se calcula con tus propias distancias"
          action={<SeeMore href="/ajustes">Ciudad base →</SeeMore>}
        />
        <p className="text-sm leading-relaxed text-white/70">{profile.geo.explanation}</p>

        <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="panel-tight p-3">
            <dt className="text-[10px] uppercase tracking-[0.14em] text-white/40">Radio de tu zona</dt>
            <dd className="num mt-1 font-mono text-lg font-semibold text-rose-300">
              {profile.geo.radiusKm} km
            </dd>
            <dd className="text-[10px] text-white/40">base: {profile.geo.radiusBasis}</dd>
          </div>
          <div className="panel-tight p-3">
            <dt className="text-[10px] uppercase tracking-[0.14em] text-white/40">P50 / P80 / P95</dt>
            <dd className="num mt-1 font-mono text-lg font-semibold">
              {profile.geo.p50Km} / {profile.geo.p80Km} / {profile.geo.p95Km} km
            </dd>
            <dd className="text-[10px] text-white/40">de tus {profile.geo.locatedExpenseCount} gastos con coordenadas</dd>
          </div>
          <div className="panel-tight p-3">
            <dt className="text-[10px] uppercase tracking-[0.14em] text-white/40">Dentro de la zona</dt>
            <dd className="num mt-1 font-mono text-lg font-semibold text-emerald-300">
              {fp(profile.geo.insideShare)}
            </dd>
            <dd className="text-[10px] text-white/40">
              {profile.geo.insideCount} de {profile.geo.locatedExpenseCount} gastos
            </dd>
          </div>
          <div className="panel-tight p-3">
            <dt className="text-[10px] uppercase tracking-[0.14em] text-white/40">Fuera de la zona</dt>
            <dd className="num mt-1 font-mono text-lg font-semibold text-rose-300">
              {fm(profile.geo.totalAwaySpend, { compact: true })}
            </dd>
            <dd className="text-[10px] text-white/40">
              {profile.geo.trips.length} cargos · {fp(profile.geo.awayShare)} de tu gasto total
            </dd>
          </div>
        </dl>

        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          <div className="panel-tight p-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/45">
              Cuenta como «fuera de tu zona»
            </p>
            <ul className="mt-2 space-y-1.5 text-xs text-white/65">
              <li>· Distancia Haversine a tu ciudad base &gt; {profile.geo.radiusKm} km</li>
              <li>· Una ciudad distinta a la modal sin coordenadas que la contradigan</li>
              <li>· Se agrupa en <b>viajes</b>: mismo lugar en días consecutivos (hueco ≤ 2 días)</li>
            </ul>
          </div>
          <div className="panel-tight p-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/45">
              NO cuenta (para no acusarte en falso)
            </p>
            <ul className="mt-2 space-y-1.5 text-xs text-white/65">
              <li>· Compras <b>Online</b> (sin desplazamiento físico)</li>
              <li>· Lo que cae dentro del radio, aunque sea otra ciudad</li>
              <li>· <b>Segundas residencias</b>: mismo lugar lejano ≥3 veces en ≥2 meses</li>
              <li>· El propio percentil se calcula con tu P80, no con tu máximo (un viaje no te agranda la zona)</li>
            </ul>
          </div>
        </div>

        {profile.geo.secondHomes.length > 0 && (
          <div className="mt-4">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/45">
              Segundas residencias detectadas
            </p>
            <div className="flex flex-wrap gap-2">
              {profile.geo.secondHomes.map((sh) => (
                <Link
                  key={sh.place}
                  href={`/transacciones?q=${encodeURIComponent(sh.place)}&m=todo`}
                  className="rounded-xl border border-fuchsia-400/25 bg-fuchsia-500/10 px-3 py-2 text-xs transition hover:bg-fuchsia-500/18"
                >
                  🏡 <b>{sh.place}</b> · {sh.count} visitas en {sh.months} meses · {sh.distanceKm} km ·{" "}
                  <span className="num">{fm(sh.total)}</span>
                </Link>
              ))}
            </div>
          </div>
        )}

        {profile.geo.tripClusters.length > 0 && (
          <div className="mt-4">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/45">
              Viajes reconstruidos por días consecutivos
            </p>
            <ul className="space-y-2">
              {profile.geo.tripClusters.slice(0, 6).map((trip) => (
                <li key={`${trip.place}-${trip.firstDate}`}>
                  <Link
                    href={`/transacciones/${trip.txIds[0]}`}
                    className="panel-tight flex flex-wrap items-center gap-3 p-2.5 transition hover:border-rose-400/40 hover:bg-rose-500/8"
                  >
                    <span className="text-base">✈️</span>
                    <span className="min-w-0 flex-1">
                      <b className="text-sm text-white/90">{trip.place}</b>
                      <span className="text-white/45">
                        {" "}
                        · {trip.dayCount} día{trip.dayCount === 1 ? "" : "s"} (
                        {formatDate(trip.firstDate, locale)} → {formatDate(trip.lastDate, locale)})
                      </span>
                    </span>
                    <span className="num text-xs text-white/50">{trip.txIds.length} gastos</span>
                    <span className="num text-sm font-semibold text-rose-300">{fm(trip.total)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Panel>

      {/* Goals under judgment */}
      {goals.length > 0 && (
        <Panel id="objetivos-juicio">
          <PanelHeader
            title="Objetivos bajo juicio"
            subtitle="Cada meta con su veredicto: calderilla, soñador, Pinterest o ya-cumplido-para-presumir"
            action={<SeeMore href="/objetivos">Gestionar →</SeeMore>}
          />
          <div className="grid gap-3 md:grid-cols-2">
            {goals.map((goal) => {
              const r = roastGoal(goal, profile);
              const ratio = goal.targetAmount > 0 ? goal.savedAmount / goal.targetAmount : 0;
              return (
                <div key={goal.id} className="panel-tight p-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: goal.color }} />
                    <Link href={`/objetivos/${goal.id}`} className="min-w-0 flex-1 truncate text-sm font-semibold hover:underline">
                      {goal.name}
                    </Link>
                    <span className="num text-xs text-white/55">{fp(ratio)}</span>
                  </div>
                  <p className="num mt-1 text-xs text-white/45">
                    {fm(goal.savedAmount)} de {fm(goal.targetAmount)}
                    {goal.targetDate ? ` · hasta ${formatDate(goal.targetDate, locale, { withYear: true })}` : " · sin fecha"}
                  </p>
                  <div className="mt-2">
                    <Progress value={goal.savedAmount} max={goal.targetAmount} color={goal.color} height="h-1.5" />
                  </div>
                  <div className="mt-2">
                    <MicroRoast emoji={r.emoji} text={r.text} severity={r.severity} href={`/objetivos/${goal.id}`} />
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
      )}

      {/* Habits + Benford */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel id="habitos">
          <PanelHeader
            title="Tu semana bajo el microscopio"
            subtitle={
              profile.habits.worstDay
                ? `Peor día: ${profile.habits.worstDay.label} (${fm(profile.habits.worstDay.avgPerCalendarDay)}/día) · ratio finde/semana: ${profile.habits.weekendRatio ? profile.habits.weekendRatio.toFixed(2).replace(".", ",") + "×" : "n/a"}`
                : "Sin historial suficiente"
            }
          />
          <WeekdayBars days={profile.habits.weekdays} currency={currency} locale={locale} />
          <dl className="mt-4 grid grid-cols-3 gap-2 text-xs">
            <div className="panel-tight p-2.5">
              <dt className="text-[10px] uppercase tracking-[0.12em] text-white/40">Hormigas ≤{profile.habits.microThreshold}€</dt>
              <dd className="num mt-1 font-semibold text-white/85">
                {profile.habits.microCount} · {fm(profile.habits.microTotal, { compact: true })}
              </dd>
            </div>
            <div className="panel-tight p-2.5">
              <dt className="text-[10px] uppercase tracking-[0.12em] text-white/40">Precios ,99/,95</dt>
              <dd className="num mt-1 font-semibold text-white/85">
                {fp(profile.habits.psychPriceShare)} ({profile.habits.psychPriceCount})
              </dd>
            </div>
            <div className="panel-tight p-2.5">
              <dt className="text-[10px] uppercase tracking-[0.12em] text-white/40">Post-nómina (72h)</dt>
              <dd className="num mt-1 font-semibold text-white/85">
                {profile.habits.paydaySplashRatio
                  ? `${profile.habits.paydaySplashRatio.toFixed(1).replace(".", ",")}×`
                  : "n/a"}
              </dd>
            </div>
          </dl>
        </Panel>

        <Panel id="benford">
          <PanelHeader
            title="Test de la Ley de Benford (primer dígito)"
            subtitle={
              profile.habits.benford.n < 25
                ? `Necesito ≥25 gastos (llevas ${profile.habits.benford.n}) para acusarte de fraude contable.`
                : profile.habits.benford.suspicious
                  ? `SOSPECHOSO: χ² = ${profile.habits.benford.chiSquare.toFixed(1)} > 15,51 (α=0,05, df=8).`
                  : `Aprobado por los pelos: χ² = ${profile.habits.benford.chiSquare.toFixed(1)} ≤ 15,51 (α=0,05, df=8).`
            }
          />
          <BenfordChart result={profile.habits.benford} locale={locale} />
          <p className="mt-3 text-xs text-white/45">
            En contabilidad forense, los gastos naturales empiezan por <code className="font-mono">1</code> el 30,1% de
            las veces y por <code className="font-mono">9</code> el 4,6%. Los alquileres fijos y las cifras inventadas
            destrozan la curva.
          </p>
        </Panel>
      </div>

      {/* Category z-score table */}
      {profile.concentration.categories.length > 0 && (
        <Panel>
          <PanelHeader
            title="Tabla de desviaciones por categoría"
            subtitle={`${monthLabel(month, locale)} vs media histórica · HHI = ${formatNumber(profile.concentration.hhi, locale)} · Entropía = ${profile.concentration.entropy.toFixed(2)} · toca una fila para abrir`}
            action={<SeeMore href={`/categorias?m=${month}`}>Categorías →</SeeMore>}
          />
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-[0.12em] text-white/40">
                  <th className="pb-2 font-medium">Categoría</th>
                  <th className="pb-2 text-right font-medium">Mes actual</th>
                  <th className="pb-2 text-right font-medium">Media μ ± σ</th>
                  <th className="pb-2 text-right font-medium">z-score</th>
                  <th className="pb-2 text-right font-medium">Estado</th>
                  <th className="pb-2 pl-4 font-medium">Dictamen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {profile.concentration.categories.map((cat) => (
                  <tr key={cat.id} className="group relative transition hover:bg-white/[0.04]">
                    <td className="py-2.5">
                      <Link href={`/categorias/${cat.id}?m=${month}`} className="flex items-center gap-2 after:absolute after:inset-0">
                        <span>{cat.icon}</span>
                        <span className="font-medium text-white/90 group-hover:underline">{cat.name}</span>
                      </Link>
                    </td>
                    <td className="num py-2.5 text-right font-semibold text-white/85">
                      {cat.currentMonth > 0 ? fm(cat.currentMonth) : "—"}
                    </td>
                    <td className="num py-2.5 text-right font-mono text-xs text-white/50">
                      {cat.histMonths > 0 ? `${fm(cat.histMean)} ± ${fm(cat.histStd)}` : "sin base"}
                    </td>
                    <td
                      className={`num py-2.5 text-right font-mono text-xs font-semibold ${
                        cat.z !== null && cat.z >= 1.5
                          ? "text-rose-300"
                          : cat.z !== null && cat.z <= -1
                            ? "text-cyan-300"
                            : "text-white/55"
                      }`}
                    >
                      {fmtZ(cat.z)}
                    </td>
                    <td className="py-2.5 text-right">
                      <Pill
                        tone={
                          cat.severity === "nuclear"
                            ? "bad"
                            : cat.severity === "spicy"
                              ? "warn"
                              : "info"
                        }
                      >
                        {severityLabel(cat.severity)}
                      </Pill>
                    </td>
                    <td className="py-2.5 pl-4 text-xs text-white/60">{cat.quip}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
    </div>
  );
}
