import { AppLink as Link } from "@/components/AppLink";
import { AutoForm } from "@/components/AutoForm";
import { TransactionForm } from "@/components/forms";
import { Icon } from "@/components/Icons";
import { MonthSwitcher } from "@/components/MonthSwitcher";
import { MicroRoast } from "@/components/Sass";
import { TxRow } from "@/components/TxRow";
import { EmptyState, Flash, Overlay, Panel } from "@/components/ui";
import { buildFinancialProfile } from "@/lib/profiler";
import {
  currentMonthKey,
  formatDate,
  formatMoney,
  isISODate,
  monthLabel,
  monthRange,
  parseMonthKey,
  todayISO,
} from "@/lib/format";
import { withParams } from "@/lib/links";
import { getAccounts, getCategories, getSettings, getTransactions, sumTransactions } from "@/lib/queries";
import { getViewer } from "@/lib/session";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{
  m?: string;
  desde?: string;
  hasta?: string;
  type?: string;
  cat?: string;
  acc?: string;
  q?: string;
  nuevo?: string;
  ok?: string;
  error?: string;
}>;

export default async function TransactionsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const uid = (await getViewer()).userId;

  const allTime = sp.m === "todo";
  const rangeMode = !allTime && isISODate(sp.desde) && isISODate(sp.hasta);
  const month = parseMonthKey(allTime || rangeMode ? null : sp.m);
  const rangeFrom = rangeMode ? (sp.desde as string) : null;
  const rangeTo = rangeMode ? (sp.hasta as string) : null;
  const type = sp.type === "income" || sp.type === "expense" || sp.type === "transfer" ? sp.type : "all";
  const categoryId = sp.cat ? Number(sp.cat) || null : null;
  const accountId = sp.acc ? Number(sp.acc) || null : null;
  const search = sp.q?.trim() || null;

  const filters = {
    month: allTime || rangeMode ? null : month,
    from: rangeFrom,
    to: rangeTo,
    type,
    categoryId,
    accountId,
    search,
  };

  const periodParams = allTime ? { m: "todo" } : rangeMode ? { desde: rangeFrom, hasta: rangeTo } : { m: month };
  const currentPath = withParams("/transacciones", {
    ...periodParams,
    type: type === "all" ? null : type,
    cat: categoryId,
    acc: accountId,
    q: search,
  });

  const [settings, accounts, categories, list, totals, profile] = await Promise.all([
    getSettings(uid),
    getAccounts(uid),
    getCategories(uid),
    getTransactions(uid, { ...filters, limit: 300 }),
    sumTransactions(uid, filters),
    buildFinancialProfile(uid, month),
  ]);
  const { currency, locale } = settings;
  const money = (value: number) => formatMoney(value, currency, locale);

  const periodLabel = allTime
    ? "Todo el historial"
    : rangeMode
      ? `Del ${formatDate(rangeFrom as string, locale, { withYear: true })} al ${formatDate(rangeTo as string, locale, { withYear: true })}`
      : monthLabel(month, locale);
  const creating = sp.nuevo === "1";
  const defaultDate = month === currentMonthKey() || allTime || rangeMode ? todayISO() : monthRange(month).from;
  const anyFilters = type !== "all" || Boolean(categoryId) || Boolean(accountId) || Boolean(search);
  const expenseCategories = categories.filter((c) => c.kind === "expense");
  const incomeCategories = categories.filter((c) => c.kind === "income");
  const filterAccount = accounts.find((a) => a.id === accountId);
  const filterCategory = categories.find((c) => c.id === categoryId);
  const exportQuery = new URLSearchParams(
    Object.entries({ ...periodParams, type: type === "all" ? "" : type, cat: categoryId ?? "", acc: accountId ?? "", q: search ?? "" })
      .filter(([, v]) => v !== null && v !== "")
      .map(([k, v]) => [k, String(v)]),
  ).toString();

  return (
    <div className="space-y-5">
      <Flash ok={sp.ok} error={sp.error} />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Movimientos</h1>
          <p className="mt-1 text-sm text-white/50">
            {periodLabel} · {totals.count} resultados
            {filterAccount && (
              <>
                {" · "}
                <Link href={`/cuentas/${filterAccount.id}`} className="text-brand-300 hover:underline">
                  {filterAccount.name}
                </Link>
              </>
            )}
            {filterCategory && (
              <>
                {" · "}
                <Link href={`/categorias/${filterCategory.id}`} className="text-brand-300 hover:underline">
                  {filterCategory.icon} {filterCategory.name}
                </Link>
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {allTime || rangeMode ? (
            <Link href={withParams(currentPath, { m: currentMonthKey(), desde: null, hasta: null })} className="btn btn-ghost">
              <Icon name="calendar" className="h-4 w-4" />
              Vista mensual
            </Link>
          ) : (
            <>
              <MonthSwitcher
                month={month}
                basePath="/transacciones"
                keep={{ type: type === "all" ? null : type, cat: categoryId, acc: accountId, q: search }}
              />
              <Link href={withParams(currentPath, { m: "todo" })} className="btn btn-ghost">
                Todo el historial
              </Link>
            </>
          )}
          <Link href={withParams(currentPath, { nuevo: 1 })} className="btn btn-primary">
            <Icon name="plus" className="h-4 w-4" />
            Nuevo movimiento
          </Link>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { key: "income", label: "Ingresos", value: totals.income, className: "text-emerald-300" },
          { key: "expense", label: "Gastos", value: totals.expense, className: "text-rose-300" },
          { key: "transfer", label: "Transferencias", value: totals.transfers, className: "text-indigo-300" },
        ].map((item) => (
          <Link
            key={item.key}
            href={withParams(currentPath, { type: type === item.key ? null : item.key })}
            className={`panel block p-4 transition hover:border-white/20 ${type === item.key ? "!border-brand-400/60" : ""}`}
          >
            <p className="text-[11px] uppercase tracking-[0.14em] text-white/40">
              {item.label} {type === item.key ? "· filtrando" : ""}
            </p>
            <p className={`num mt-1 text-xl font-semibold ${item.className}`}>{money(item.value)}</p>
          </Link>
        ))}
      </div>

      <Panel className="!p-4">
        <AutoForm className="flex flex-wrap items-center gap-2">
          {Object.entries(periodParams).map(([key, value]) =>
            value ? <input key={key} type="hidden" name={key} value={value} /> : null,
          )}
          <div className="relative min-w-[200px] flex-1">
            <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35" />
            <input type="search" name="q" defaultValue={search ?? ""} placeholder="Buscar concepto, comercio, ciudad o nota…" className="field pl-9" />
          </div>
          <select name="type" defaultValue={type === "all" ? "" : type} className="field w-auto min-w-[130px]">
            <option value="">Todos los tipos</option>
            <option value="expense">Gastos</option>
            <option value="income">Ingresos</option>
            <option value="transfer">Transferencias</option>
          </select>
          <select name="cat" defaultValue={categoryId ?? ""} className="field w-auto min-w-[160px]">
            <option value="">Todas las categorías</option>
            <optgroup label="Gasto">
              {expenseCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.icon} {c.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Ingreso">
              {incomeCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.icon} {c.name}
                </option>
              ))}
            </optgroup>
          </select>
          <select name="acc" defaultValue={accountId ?? ""} className="field w-auto min-w-[150px]">
            <option value="">Todas las cuentas</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <button type="submit" className="btn btn-ghost">
            <Icon name="filter" className="h-4 w-4" />
            Aplicar
          </button>
          {anyFilters && (
            <Link href={withParams("/transacciones", periodParams)} className="btn btn-ghost">
              Limpiar
            </Link>
          )}
          <a href={`/api/export?${exportQuery}`} className="btn btn-ghost" download title="Descargar los movimientos filtrados en CSV">
            <Icon name="download" className="h-4 w-4" />
            CSV
          </a>
        </AutoForm>
      </Panel>

      {profile.tickets.n > 0 && (
        <MicroRoast
          emoji="⚖️"
          severity={profile.geo.trips.length > 0 || profile.tickets.monthOutliers.length > 0 ? "spicy" : "suspicious"}
          text={`${profile.quips.transactions} Pasa el ratón por las etiquetas o abre cualquier fila para leer su autopsia estadística.`}
          href={`/juicios?m=${month}`}
        />
      )}

      <Panel>
        {list.length === 0 ? (
          <EmptyState
            icon="list"
            title="Sin resultados"
            description={anyFilters ? "Prueba a relajar los filtros o cambia de periodo." : "Aún no hay movimientos en este periodo."}
          >
            <Link href={withParams(currentPath, { nuevo: 1 })} className="btn btn-primary">
              <Icon name="plus" className="h-4 w-4" />
              Añadir movimiento
            </Link>
          </EmptyState>
        ) : (
          <ul className="-mx-2 divide-y divide-white/5">
            {list.map((row) => (
              <TxRow
                key={row.id}
                row={row}
                currency={currency}
                locale={locale}
                showActions
                backPath={currentPath}
                tag={profile.txTags[row.id]}
              />
            ))}
          </ul>
        )}
        {list.length >= 300 && (
          <p className="mt-3 text-xs text-white/40">Mostrando los 300 movimientos más recientes del filtro actual.</p>
        )}
      </Panel>

      {creating && accounts.length > 0 && (
        <Overlay wide title="Nuevo movimiento" subtitle="Se añadirá y volverás a esta lista" backHref={currentPath}>
          <TransactionForm
            accounts={accounts}
            categories={categories}
            back={currentPath}
            submitLabel="Añadir movimiento"
            cancelHref={currentPath}
            initial={{
              type: type === "all" ? "expense" : type,
              date: defaultDate,
              accountId: accountId ?? accounts.find((a) => a.type === "checking")?.id ?? accounts[0]?.id,
              categoryId,
            }}
          />
        </Overlay>
      )}

      {creating && accounts.length === 0 && (
        <Overlay title="Crea una cuenta primero" backHref={currentPath}>
          <p className="text-sm text-white/60">yafta necesita al menos una cuenta para apuntar movimientos.</p>
          <Link href="/cuentas?nuevo=1" className="btn btn-primary mt-4 w-full">
            Crear cuenta
          </Link>
        </Overlay>
      )}
    </div>
  );
}
