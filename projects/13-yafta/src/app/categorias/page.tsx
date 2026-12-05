import { AppLink as Link } from "@/components/AppLink";
import { DeleteButton } from "@/components/DeleteButton";
import { CategoryForm } from "@/components/forms";
import { Icon } from "@/components/Icons";
import { MonthSwitcher } from "@/components/MonthSwitcher";
import { MicroRoast } from "@/components/Sass";
import { Flash, Overlay, Panel, PanelHeader } from "@/components/ui";
import { formatMoney, formatPercent, monthLabel, monthRange, parseMonthKey } from "@/lib/format";
import { buildFinancialProfile } from "@/lib/profiler";
import { getCategories, getCategoryBreakdown, getSettings } from "@/lib/queries";
import { getViewer } from "@/lib/session";
import { fmtZ } from "@/lib/stats";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ m?: string; nuevo?: string; kind?: string; ok?: string; error?: string }>;

export default async function CategoriesPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const uid = (await getViewer()).userId;
  const month = parseMonthKey(sp.m);
  const { from, to } = monthRange(month);
  const backPath = `/categorias?m=${month}`;

  const [settings, categories, spending, income, profile] = await Promise.all([
    getSettings(uid),
    getCategories(uid),
    getCategoryBreakdown(uid, from, to, "expense"),
    getCategoryBreakdown(uid, from, to, "income"),
    buildFinancialProfile(uid, month),
  ]);
  const { currency, locale } = settings;
  const money = (value: number) => formatMoney(value, currency, locale);
  const spentMap = new Map(spending.map((s) => [s.id, s]));
  const incomeMap = new Map(income.map((s) => [s.id, s]));
  const baseMap = new Map(profile.concentration.categories.map((b) => [b.id, b]));

  const renderGroup = (kind: "expense" | "income") => {
    const list = categories.filter((c) => c.kind === kind);
    const map = kind === "expense" ? spentMap : incomeMap;
    const total = list.reduce((acc, c) => acc + (map.get(c.id)?.total ?? 0), 0);
    return (
      <Panel>
        <PanelHeader
          title={kind === "expense" ? "Categorías de gasto" : "Categorías de ingreso"}
          subtitle={`${list.length} categorías · ${money(total)} en ${monthLabel(month, locale)}`}
          action={
            <Link href={`/categorias?nuevo=1&kind=${kind}&m=${month}`} className="btn btn-ghost">
              <Icon name="plus" className="h-3.5 w-3.5" />
              Añadir
            </Link>
          }
        />
        {list.length === 0 ? (
          <p className="py-6 text-center text-sm text-white/40">Todavía no hay categorías.</p>
        ) : (
          <ul className="-mx-2 space-y-0.5">
            {list.map((category) => {
              const stat = map.get(category.id);
              return (
                <li key={category.id} className="group relative flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-white/[0.05]">
                  <Link
                    href={`/categorias/${category.id}?m=${month}`}
                    aria-label={`Abrir ${category.name}`}
                    className="absolute inset-0 z-0 rounded-xl focus-visible:outline-2 focus-visible:outline-indigo-400"
                  />
                  <span
                    className="pointer-events-none relative z-10 grid h-9 w-9 shrink-0 place-items-center rounded-xl text-base"
                    style={{ background: `${category.color}22`, boxShadow: `inset 0 0 0 1px ${category.color}40` }}
                  >
                    {category.icon}
                  </span>
                  <div className="pointer-events-none relative z-10 min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-white/90">{category.name}</p>
                    <p className="num text-[11px] text-white/40">
                      {stat
                        ? `${stat.count} movs. · ${formatPercent(stat.share, locale)}${baseMap.get(category.id)?.z !== null && baseMap.get(category.id)?.z !== undefined ? ` · ${fmtZ(baseMap.get(category.id)!.z)}` : ""}`
                        : category.usage === 0
                          ? "Decorativa: 0 movimientos en tu historia"
                          : `Sin uso este mes · ${category.usage} en total`}
                    </p>
                  </div>
                  <span className="num pointer-events-none relative z-10 shrink-0 text-sm font-semibold text-white/85">
                    {stat ? money(stat.total) : "—"}
                  </span>
                  <div className="relative z-20 shrink-0">
                    <DeleteButton
                      actionUrl="/api/m/category-delete"
                      fields={{ id: category.id, back: backPath }}
                      variant="icon"
                      confirmLabel="¿Borrar?"
                      title={`Eliminar ${category.name}`}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    );
  };

  return (
    <div className="space-y-5">
      <Flash ok={sp.ok} error={sp.error} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Categorías</h1>
          <p className="mt-1 text-sm text-white/50">Toca una categoría para ver su evolución, presupuesto y movimientos.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MonthSwitcher month={month} basePath="/categorias" />
          <Link href={`/categorias?nuevo=1&m=${month}`} className="btn btn-primary">
            <Icon name="plus" className="h-4 w-4" />
            Nueva categoría
          </Link>
        </div>
      </div>

      {profile.tickets.n > 0 && (
        <MicroRoast
          emoji="⚖️"
          severity={profile.concentration.hhi >= 2800 ? "spicy" : "suspicious"}
          text={`${profile.quips.categories} En economía antimonopolio >2.500 es alta concentración.`}
          href={`/juicios?m=${month}`}
        />
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {renderGroup("expense")}
        {renderGroup("income")}
      </div>

      {sp.nuevo && (
        <Overlay title="Nueva categoría" subtitle="Al crearla irás a su página" backHref={backPath}>
          <CategoryForm back={backPath} defaultKind={sp.kind === "income" ? "income" : "expense"} submitLabel="Crear categoría" cancelHref={backPath} />
        </Overlay>
      )}
    </div>
  );
}
