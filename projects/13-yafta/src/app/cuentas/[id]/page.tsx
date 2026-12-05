import { AppLink as Link } from "@/components/AppLink";
import { notFound } from "next/navigation";
import { BalanceArea, DonutChart, MonthlyBars } from "@/components/Charts";
import { DeleteButton } from "@/components/DeleteButton";
import { AccountForm } from "@/components/forms";
import { Icon } from "@/components/Icons";
import { MonthSwitcher } from "@/components/MonthSwitcher";
import { MicroRoast } from "@/components/Sass";
import { TxRow } from "@/components/TxRow";
import { BackLink, Flash, Panel, PanelHeader, Pill, SeeMore, StatCard } from "@/components/ui";
import { accountTypeLabel, formatMoney, monthLabel, monthRange, parseMonthKey } from "@/lib/format";
import { buildFinancialProfile, roastAccount } from "@/lib/profiler";
import {
  getAccount,
  getAccountMonthFlows,
  getBalanceTrend,
  getCategoryBreakdown,
  getMonthlyTrend,
  getSettings,
  getTransactions,
} from "@/lib/queries";
import { getViewer } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AccountDetailPage({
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
  const { from, to } = monthRange(month);

  const [settings, account, flows, balance, trend, breakdown, list, profile] = await Promise.all([
    getSettings(uid),
    getAccount(uid, id),
    getAccountMonthFlows(uid, id, month),
    getBalanceTrend(uid, month, 6, id),
    getMonthlyTrend(uid, month, 6, { accountId: id }),
    getCategoryBreakdown(uid, from, to, "expense", { accountId: id }),
    getTransactions(uid, { month, accountId: id, limit: 80 }),
    buildFinancialProfile(uid, month),
  ]);
  if (!account) notFound();
  const accRoast = roastAccount(account, profile);

  const { currency, locale } = settings;
  const money = (value: number, options?: Parameters<typeof formatMoney>[3]) => formatMoney(value, currency, locale, options);
  const selfPath = `/cuentas/${id}?m=${month}`;
  const txBase = `/transacciones?acc=${id}`;
  const net = flows.income - flows.expense + flows.transfersIn - flows.transfersOut;

  return (
    <div className="space-y-5">
      <BackLink href="/cuentas">Todas las cuentas</BackLink>
      <Flash ok={sp.ok} error={sp.error} />

      <section className="panel relative overflow-hidden p-5">
        <div className="absolute inset-x-0 top-0 h-1.5" style={{ background: account.color }} />
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-70"
          style={{ background: `radial-gradient(circle, ${account.color}40 0%, transparent 70%)` }}
        />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Pill>{accountTypeLabel(account.type)}</Pill>
              <Pill tone="info">{account.currency}</Pill>
              {account.archived && <Pill tone="warn">archivada</Pill>}
            </div>
            <h1 className="mt-2 truncate text-2xl font-semibold tracking-tight sm:text-3xl">{account.name}</h1>
            <p className="text-sm text-white/50">{account.institution ?? "Sin banco"}</p>
          </div>
          <div className="text-right">
            <p className="text-[11px] uppercase tracking-[0.16em] text-white/45">Balance actual</p>
            <p className={`num text-4xl font-semibold tracking-tight sm:text-5xl ${account.balance < 0 ? "text-rose-300" : ""}`}>
              {money(account.balance)}
            </p>
            <p className="mt-1 text-xs text-white/40">
              Saldo inicial {money(account.startingBalance)} · {account.movements} movimientos en total
            </p>
          </div>
        </div>
        <div className="relative mt-4">
          <MicroRoast emoji={accRoast.emoji} text={accRoast.text} severity={accRoast.severity} href={`/juicios?m=${month}`} />
        </div>
        <div className="relative mt-4 flex flex-wrap items-center gap-2">
          <Link href={`/transacciones?nuevo=1&acc=${id}&m=${month}`} className="btn btn-primary">
            <Icon name="plus" className="h-4 w-4" />
            Movimiento en esta cuenta
          </Link>
          <a href="#editar" className="btn btn-ghost">
            <Icon name="edit" className="h-4 w-4" />
            Editar
          </a>
          <Link href={`${txBase}&m=todo`} className="btn btn-ghost">
            <Icon name="list" className="h-4 w-4" />
            Todo su historial
          </Link>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-white/70">{monthLabel(month, locale)}</h2>
        <MonthSwitcher month={month} basePath={`/cuentas/${id}`} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Ingresos" value={money(flows.income)} tone="positive" icon="up" href={`${txBase}&m=${month}&type=income`} />
        <StatCard label="Gastos" value={money(flows.expense)} tone="negative" icon="down" href={`${txBase}&m=${month}&type=expense`} />
        <StatCard
          label="Transferencias"
          value={money(flows.transfersIn - flows.transfersOut, { sign: true })}
          tone="accent"
          icon="swap"
          href={`${txBase}&m=${month}&type=transfer`}
          hint={`Entran ${money(flows.transfersIn)} · salen ${money(flows.transfersOut)}`}
        />
        <StatCard
          label="Variación del mes"
          value={money(net, { sign: true })}
          tone={net >= 0 ? "positive" : "negative"}
          icon="chart"
          href={`${txBase}&m=${month}`}
          hint={`${flows.count} movimientos`}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel href={`${txBase}&m=todo`} label="Ver todo el historial de la cuenta">
          <PanelHeader title="Balance de la cuenta" subtitle="Cierre de cada mes, últimos 6" />
          <BalanceArea points={balance.points} currency={currency} locale={locale} id={`acc-${id}`} color={account.color} />
        </Panel>
        <Panel href={`${txBase}&m=${month}`} label="Ver movimientos del mes">
          <PanelHeader title="Entradas y salidas" subtitle="Sin contar transferencias" />
          <MonthlyBars data={trend} currency={currency} locale={locale} hrefFor={(m, kind) => `${txBase}&m=${m}&type=${kind}`} />
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Panel href={`${txBase}&m=${month}`} label="Ver movimientos del mes" className="lg:col-span-3">
          <PanelHeader
            title="Movimientos"
            subtitle={`${list.length} en ${monthLabel(month, locale)}`}
            action={<SeeMore href={`${txBase}&m=${month}`}>Filtrar →</SeeMore>}
          />
          {list.length === 0 ? (
            <p className="py-6 text-center text-sm text-white/40">Sin movimientos este mes en esta cuenta.</p>
          ) : (
            <ul className="-mx-2 divide-y divide-white/5">
              {list.map((row) => (
                <TxRow key={row.id} row={row} currency={currency} locale={locale} tag={profile.txTags[row.id]} />
              ))}
            </ul>
          )}
        </Panel>
        <Panel className="lg:col-span-2">
          <PanelHeader title="¿En qué se va?" subtitle="Gastos de esta cuenta por categoría" />
          {breakdown.length === 0 ? (
            <p className="text-sm text-white/40">Sin gastos este mes.</p>
          ) : (
            <DonutChart
              slices={breakdown}
              currency={currency}
              locale={locale}
              label="Gasto"
              hrefFor={(slice) => (slice.id ? `/categorias/${slice.id}?m=${month}` : undefined)}
            />
          )}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Panel id="editar" className="lg:col-span-3">
          <PanelHeader title="Editar cuenta" />
          <AccountForm
            back={selfPath}
            defaultCurrency={currency}
            submitLabel="Guardar cambios"
            initial={{
              id: account.id,
              name: account.name,
              type: account.type,
              institution: account.institution,
              currency: account.currency,
              startingBalance: account.startingBalance,
              color: account.color,
            }}
          />
        </Panel>
        <Panel className="lg:col-span-2">
          <PanelHeader title="Zona peligrosa" subtitle="Acciones que no se pueden deshacer (bueno, archivar sí)" />
          <div className="space-y-3">
            <form method="post" action="/api/m/account-archive">
              <input type="hidden" name="id" value={account.id} />
              <input type="hidden" name="back" value={selfPath} />
              <button type="submit" className="btn btn-ghost w-full">
                <Icon name="archive" className="h-4 w-4" />
                {account.archived ? "Restaurar cuenta" : "Archivar cuenta"}
              </button>
            </form>
            <p className="text-xs text-white/45">
              Eliminarla borrará también sus <b className="text-white/70">{account.movements} movimientos</b>. Las
              transferencias desde otras cuentas quedarán sin destino.
            </p>
            <DeleteButton
              actionUrl="/api/m/account-delete"
              fields={{ id: account.id, back: "/cuentas" }}
              label="Eliminar cuenta"
              confirmLabel={`¿Seguro? Borrar cuenta y ${account.movements} movimientos`}
              className="w-full [&>button]:w-full"
            />
          </div>
        </Panel>
      </div>
    </div>
  );
}
