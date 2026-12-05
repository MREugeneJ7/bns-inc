import { AppLink as Link } from "@/components/AppLink";
import { ConfirmWordButton } from "@/components/ConfirmDeleteButton";
import { DeleteButton } from "@/components/DeleteButton";
import { LogoutButton } from "@/components/LogoutButton";
import { Icon } from "@/components/Icons";
import { Field, Flash, Panel, PanelHeader, Pill, StatCard } from "@/components/ui";
import { ARGON2_CONFIG } from "@/lib/crypto-config";
import { currentMonthKey, formatKiB, formatLongDate } from "@/lib/format";
import { PLACE_SUGGESTIONS } from "@/lib/geo";
import { buildFinancialProfile } from "@/lib/profiler";
import { countRows, getSettings } from "@/lib/queries";
import { getViewer } from "@/lib/session";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ ok?: string; error?: string }>;

const CURRENCIES = ["EUR", "USD", "GBP", "MXN", "ARS", "COP", "CLP", "BRL", "CHF", "JPY"];
const LOCALES = ["es-ES", "es-MX", "en-US", "en-GB", "fr-FR", "de-DE", "pt-BR", "it-IT"];

export default async function SettingsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const viewer = await getViewer();
  const [settings, counts, profile] = await Promise.all([
    getSettings(viewer.userId),
    countRows(viewer.userId),
    buildFinancialProfile(viewer.userId, currentMonthKey()),
  ]);

  const cryptoFacts = [
    { label: "Derivación", value: "Argon2id" },
    { label: "Memoria", value: formatKiB(ARGON2_CONFIG.memoryKiB) },
    { label: "Coste", value: `t = ${ARGON2_CONFIG.timeCost} · p = ${ARGON2_CONFIG.parallelism}` },
    { label: "Tiempo mínimo", value: `${(ARGON2_CONFIG.minMs / 1000).toFixed(0)} s` },
    { label: "Hash en reposo", value: "ChaCha20-Poly1305" },
    { label: "Sesión", value: "OAuth2 · localStorage + URL" },
  ];

  return (
    <div className="space-y-5">
      <Flash ok={sp.ok} error={sp.error} />
      <div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Ajustes</h1>
        <p className="mt-1 text-sm text-white/50">Preferencias, tu cuenta y herramientas de datos.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Cuentas" value={String(counts.accounts)} icon="wallet" href="/cuentas" />
        <StatCard label="Movimientos" value={String(counts.transactions)} icon="list" href="/transacciones?m=todo" />
        <StatCard label="Categorías" value={String(counts.categories)} icon="tag" href="/categorias" />
        <StatCard label="Presupuestos" value={String(counts.budgets)} icon="target" href="/presupuestos" />
        <StatCard label="Objetivos" value={String(counts.goals)} icon="flag" href="/objetivos" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel>
          <PanelHeader title="Preferencias" subtitle="Moneda, formato regional y cómo te saludamos" />
          <form method="post" action="/api/m/settings-save" className="space-y-4">
            <input type="hidden" name="back" value="/ajustes" />
            <Field label="Nombre">
              <input name="displayName" defaultValue={settings.displayName} maxLength={40} className="field" />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Moneda">
                <select name="currency" defaultValue={settings.currency} className="field">
                  {CURRENCIES.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Formato regional">
                <select name="locale" defaultValue={settings.locale} className="field">
                  {LOCALES.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field
              label="Ciudad base (hábitat natural)"
              hint={
                settings.homeLocation
                  ? `Fijada manualmente. Cualquier gasto a >80 km de ${settings.homeLocation} activa el interrogatorio de viaje.`
                  : profile.geo.homeName
                    ? `Auto-detectada por centroide mediano: ${profile.geo.homeName}. Déjalo vacío para seguir infiriéndola.`
                    : "Opcional. Déjalo vacío para inferirla automáticamente con tus gastos."
              }
            >
              <input
                name="homeLocation"
                list="yafta-home-places"
                defaultValue={settings.homeLocation ?? ""}
                placeholder={profile.geo.homeName ?? "Ej. Madrid, Ciudad de México, Buenos Aires…"}
                maxLength={80}
                className="field"
              />
              <datalist id="yafta-home-places">
                {PLACE_SUGGESTIONS.filter((p) => p !== "Online").map((place) => (
                  <option key={place} value={place} />
                ))}
              </datalist>
            </Field>
            <button type="submit" className="btn btn-primary w-full">
              Guardar preferencias
            </button>
          </form>
        </Panel>

        <Panel>
          {viewer.isDemo ? (
            <>
              <PanelHeader title="Estás en la demo compartida" subtitle="Todo lo que ves aquí es de todo el mundo" />
              <p className="text-sm text-white/60">
                Crea tu cuenta para tener tus propios datos. Tu contraseña se protegerá con una configuración
                deliberadamente exagerada:
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href="/registro" className="btn btn-primary">
                  Salir de la demo y crear mi cuenta
                  <Icon name="right" className="h-4 w-4" />
                </Link>
                <Link href="/entrar" className="btn btn-ghost">
                  <Icon name="login" className="h-4 w-4" />
                  Ya tengo cuenta
                </Link>
              </div>
            </>
          ) : (
            <>
              <PanelHeader title="Tu cuenta" subtitle="Protegida de forma ridículamente seria" />
              <div className="flex items-center gap-3">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500 to-emerald-500 text-lg font-bold">
                  {viewer.username.slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold">{viewer.username}</p>
                  <p className="text-xs text-white/45">
                    {viewer.createdAt ? `Desde ${formatLongDate(viewer.createdAt, settings.locale)}` : ""}
                  </p>
                </div>
                <Pill tone="good">🔑 OAuth2 Bearer</Pill>
              </div>
            </>
          )}
          <dl className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {cryptoFacts.map((fact) => (
              <div key={fact.label} className="panel-tight p-3">
                <dt className="text-[10px] uppercase tracking-[0.14em] text-white/40">{fact.label}</dt>
                <dd className="num mt-1 text-sm font-semibold">{fact.value}</dd>
              </div>
            ))}
          </dl>
          {!viewer.isDemo && viewer.token && (
            <dl className="mt-4 grid gap-2 rounded-2xl border border-white/8 bg-black/20 p-4 text-xs sm:grid-cols-3">
              <div>
                <dt className="text-[10px] uppercase tracking-[0.14em] text-white/40">client_id</dt>
                <dd className="num mt-1 font-mono text-white/80">{viewer.token.clientId}</dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-[0.14em] text-white/40">scope</dt>
                <dd className="num mt-1 font-mono text-white/80">{viewer.token.scope}</dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-[0.14em] text-white/40">access token caduca</dt>
                <dd className="num mt-1 text-white/80">{formatLongDate(viewer.token.expiresAt.slice(0, 10), settings.locale)}</dd>
              </div>
              <p className="text-white/40 sm:col-span-3">
                Cero cookies. Los tokens viven en <code className="font-mono">localStorage</code> y{" "}
                <code className="font-mono">sessionStorage</code>, y el access token viaja en la URL como{" "}
                <code className="font-mono">?at=…</code> (grants <code className="font-mono">password</code>,{" "}
                <code className="font-mono">refresh_token</code> y{" "}
                <code className="font-mono">authorization_code</code> en{" "}
                <code className="font-mono">/oauth/token</code>). Si abres yafta en otra pestaña, pega una URL con tu
                token y sigues dentro.
              </p>
            </dl>
          )}
          {!viewer.isDemo && (
            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/8 pt-4">
              <LogoutButton label="Cerrar sesión (tardará 5 s, a propósito)" />
              <DeleteButton
                actionUrl="/api/m/account-destroy"
                fields={{}}
                label="Eliminar mi cuenta"
                confirmLabel="¿Seguro? Se borra la cuenta y TODOS sus datos"
              />
            </div>
          )}
        </Panel>
      </div>

      <Panel>
        <PanelHeader
          title="Datos"
          subtitle={viewer.isDemo ? "Restaura o vacía la demo compartida" : "Carga un escenario de ejemplo, exporta o empieza de cero"}
        />
        <div className="flex flex-wrap items-center gap-2">
          {viewer.isDemo ? (
            <form method="post" action="/api/m/data-demo">
              <button type="submit" className="btn btn-primary">
                <Icon name="spark" className="h-4 w-4" />
                Restaurar la demo
              </button>
            </form>
          ) : (
            <ConfirmWordButton
              actionUrl="/api/m/data-demo"
              fields={{ back: "/ajustes" }}
              label="Reemplazar con datos de ejemplo"
              warning="Irreversible: se borran TODAS tus cuentas, movimientos, presupuestos y objetivos y se sustituyen por los de la demo."
            />
          )}
          <ConfirmWordButton
            actionUrl="/api/m/data-wipe"
            fields={{ back: "/ajustes" }}
            label={viewer.isDemo ? "Vaciar la demo" : "Borrar todos mis datos"}
            warning="Irreversible: se borran todas tus cuentas, movimientos, presupuestos y objetivos. La cuenta y tu contraseña se conservan."
          />
          <a href="/api/export?m=todo" className="btn btn-ghost" download>
            <Icon name="download" className="h-4 w-4" />
            Exportar todo en CSV
          </a>
        </div>
        <p className="mt-3 text-xs text-white/40">
          Los datos de ejemplo crean 5 cuentas, 16 categorías, ~175 movimientos de 7 meses, presupuestos y 3 objetivos.
        </p>
      </Panel>

      <Panel>
        <PanelHeader title="API" subtitle="Endpoints JSON (usan tu cookie de sesión)" />
        <ul className="space-y-2 text-sm">
          {[
            { method: "GET", path: "/api/profile?m=2026-12", desc: "Perfilado estadístico y veredictos sassy" },
            { method: "GET", path: "/api/summary?m=2026-12", desc: "Resumen del mes" },
            { method: "GET", path: "/api/transactions?m=todo&limit=20", desc: "Movimientos paginados" },
            { method: "POST", path: "/api/transactions", desc: "Crear un movimiento" },
            { method: "GET", path: "/api/export?m=todo", desc: "Exportar a CSV" },
            { method: "POST", path: "/api/auth/signup · /login · /logout", desc: "Autenticación (≈5 s, a propósito)" },
            { method: "GET", path: "/api/auth/me", desc: "Quién soy" },
            { method: "GET", path: "/api/health", desc: "Estado de la conexión" },
          ].map((endpoint) => (
            <li key={endpoint.path} className="flex flex-wrap items-center gap-2">
              <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${endpoint.method === "GET" ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/15 text-amber-300"}`}>
                {endpoint.method}
              </span>
              <code className="rounded-md bg-black/40 px-2 py-0.5 font-mono text-xs text-white/75">{endpoint.path}</code>
              <span className="text-xs text-white/40">{endpoint.desc}</span>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
