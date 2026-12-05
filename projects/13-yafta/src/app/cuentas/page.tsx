import { AppLink as Link } from "@/components/AppLink";
import { DeleteButton } from "@/components/DeleteButton";
import { AccountForm } from "@/components/forms";
import { Icon } from "@/components/Icons";
import { MicroRoast, VerdictCard } from "@/components/Sass";
import { EmptyState, Flash, Overlay, Panel, PanelHeader, Pill, StatCard } from "@/components/ui";
import { accountTypeLabel, currentMonthKey, formatMoney } from "@/lib/format";
import { buildFinancialProfile, roastAccount } from "@/lib/profiler";
import { getAccounts, getSettings } from "@/lib/queries";
import { getViewer } from "@/lib/session";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ nuevo?: string; ok?: string; error?: string }>;

export default async function AccountsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const uid = (await getViewer()).userId;
  const [settings, all, profile] = await Promise.all([
    getSettings(uid),
    getAccounts(uid, { includeArchived: true }),
    buildFinancialProfile(uid, currentMonthKey()),
  ]);
  const accountVerdicts = profile.verdicts.filter((v) => v.domain === "accounts");
  const { currency, locale } = settings;
  const money = (value: number) => formatMoney(value, currency, locale);

  const accounts = all.filter((a) => !a.archived);
  const archived = all.filter((a) => a.archived);
  const positives = accounts.filter((a) => a.balance >= 0).reduce((acc, a) => acc + a.balance, 0);
  const negatives = accounts.filter((a) => a.balance < 0).reduce((acc, a) => acc + a.balance, 0);

  return (
    <div className="space-y-5">
      <Flash ok={sp.ok} error={sp.error} />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Cuentas</h1>
          <p className="mt-1 text-sm text-white/50">Toca una cuenta para ver su página: balance, gráficas y movimientos.</p>
        </div>
        <Link href="/cuentas?nuevo=1" className="btn btn-primary">
          <Icon name="plus" className="h-4 w-4" />
          Nueva cuenta
        </Link>
      </div>

      {accountVerdicts.length > 0 && (
        <div className="grid gap-3 lg:grid-cols-2">
          {accountVerdicts.slice(0, 2).map((v) => (
            <VerdictCard key={v.id} verdict={{ ...v, href: "/juicios", cta: "Abrir Tribunal" }} compact />
          ))}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Patrimonio neto"
          value={money(positives + negatives)}
          icon="wallet"
          tone={positives + negatives >= 0 ? "accent" : "negative"}
          href="/informes"
          hint={accounts.length > 0 ? `Media: ${money(profile.balances.netWorthPerAccount)}/cuenta` : undefined}
        />
        <StatCard label="En positivo" value={money(positives)} icon="up" tone="positive" />
        <StatCard
          label="Deuda / negativo"
          value={money(negatives)}
          icon="down"
          tone={negatives < 0 ? "negative" : "neutral"}
          hint={negatives < 0 ? "Regalando intereses con una sonrisa" : "Milagrosamente a cero"}
        />
      </div>

      {accounts.length === 0 ? (
        <EmptyState icon="wallet" title="Sin cuentas activas" description="Crea tu primera cuenta (corriente, ahorros, efectivo, tarjeta…) para empezar a registrar movimientos.">
          <Link href="/cuentas?nuevo=1" className="btn btn-primary">
            <Icon name="plus" className="h-4 w-4" />
            Crear cuenta
          </Link>
        </EmptyState>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {accounts.map((account) => (
            <Panel key={account.id} href={`/cuentas/${account.id}`} label={`Abrir ${account.name}`} className="overflow-hidden !p-4">
              <div className="absolute -inset-x-4 -top-4 h-1" style={{ background: account.color }} />
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="truncate text-base font-semibold">{account.name}</h2>
                  <p className="truncate text-xs text-white/45">
                    {account.institution ?? "Sin banco"} · {accountTypeLabel(account.type)}
                  </p>
                </div>
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[10px] font-bold" style={{ background: `${account.color}22`, color: account.color }}>
                  {account.currency}
                </span>
              </div>
              <p className={`num mt-4 text-3xl font-semibold tracking-tight ${account.balance < 0 ? "text-rose-300" : ""}`}>
                {money(account.balance)}
              </p>
              <p className="mt-1 text-xs text-white/40">
                Saldo inicial {money(account.startingBalance)} · {account.movements} movimientos
              </p>
              <div className="mt-3">
                {(() => {
                  const r = roastAccount(account, profile);
                  return <MicroRoast emoji={r.emoji} text={r.text} severity={r.severity} />;
                })()}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <Link href={`/cuentas/${account.id}`} className="btn btn-ghost">
                  Abrir
                  <Icon name="right" className="h-3.5 w-3.5" />
                </Link>
                <form method="post" action="/api/m/account-archive">
                  <input type="hidden" name="id" value={account.id} />
                  <input type="hidden" name="back" value="/cuentas" />
                  <button type="submit" className="btn btn-ghost" title="Archivar (deja de contar en el total)">
                    <Icon name="archive" className="h-3.5 w-3.5" />
                  </button>
                </form>
                <DeleteButton
                  actionUrl="/api/m/account-delete"
                  fields={{ id: account.id, back: "/cuentas" }}
                  variant="icon"
                  confirmLabel={`¿Borrar y sus ${account.movements} movs.?`}
                  title="Eliminar cuenta y sus movimientos"
                  className="ml-auto"
                />
              </div>
            </Panel>
          ))}
        </div>
      )}

      {archived.length > 0 && (
        <Panel>
          <PanelHeader title="Archivadas" subtitle="No cuentan en el balance total" />
          <ul className="space-y-1">
            {archived.map((account) => (
              <li key={account.id} className="flex items-center gap-3 rounded-xl px-2 py-1.5 text-sm hover:bg-white/[0.04]">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: account.color }} />
                <Link href={`/cuentas/${account.id}`} className="min-w-0 flex-1 truncate text-white/70 hover:underline">
                  {account.name}
                </Link>
                <Pill>archivada</Pill>
                <span className="num text-white/60">{money(account.balance)}</span>
                <form method="post" action="/api/m/account-archive">
                  <input type="hidden" name="id" value={account.id} />
                  <input type="hidden" name="back" value="/cuentas" />
                  <button type="submit" className="btn btn-ghost">
                    Restaurar
                  </button>
                </form>
                <DeleteButton actionUrl="/api/m/account-delete" fields={{ id: account.id, back: "/cuentas" }} variant="icon" confirmLabel="¿Borrar?" title="Eliminar cuenta" />
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {sp.nuevo && (
        <Overlay title="Nueva cuenta" subtitle="Al crearla irás directo a su página" backHref="/cuentas">
          <AccountForm back="/cuentas" defaultCurrency={currency} submitLabel="Crear cuenta" cancelHref="/cuentas" />
        </Overlay>
      )}
    </div>
  );
}
