"use client";

import { AppLink as Link } from "@/components/AppLink";
import { usePathname } from "next/navigation";
import { Icon, Logo } from "./Icons";
import { LogoutButton } from "./LogoutButton";

export type ShellViewer = { username: string; isDemo: boolean };

const NAV = [
  { href: "/", label: "Resumen", icon: "dashboard" },
  { href: "/juicios", label: "Tribunal", icon: "gavel" },
  { href: "/transacciones", label: "Movimientos", icon: "list" },
  { href: "/cuentas", label: "Cuentas", icon: "wallet" },
  { href: "/presupuestos", label: "Presupuestos", icon: "target" },
  { href: "/objetivos", label: "Objetivos", icon: "flag" },
  { href: "/informes", label: "Informes", icon: "chart" },
  { href: "/categorias", label: "Categorías", icon: "tag" },
  { href: "/ajustes", label: "Ajustes", icon: "settings" },
];

const MOBILE_NAV = NAV.filter((item) =>
  ["/", "/juicios", "/transacciones", "/cuentas", "/ajustes"].includes(item.href),
);

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function initials(name: string) {
  return name.replace(/[^a-zA-Z0-9]/g, "").slice(0, 2).toUpperCase() || "YA";
}

export function Sidebar({ viewer }: { viewer: ShellViewer }) {
  const pathname = usePathname();
  return (
    <aside className="scroll-thin sticky top-0 hidden h-dvh shrink-0 flex-col justify-between overflow-y-auto border-r border-white/8 bg-black/25 px-4 py-6 lg:flex">
      <div>
        <Link href="/" className="mb-8 flex items-center gap-3 px-2">
          <Logo />
          <span>
            <span className="block text-lg font-semibold tracking-tight">yafta</span>
            <span className="block text-[10px] uppercase tracking-[0.18em] text-white/40">
              finance tracker
            </span>
          </span>
        </Link>
        <nav className="space-y-1">
          {NAV.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${
                  active
                    ? "bg-white/10 font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,.08)]"
                    : "text-white/60 hover:bg-white/5 hover:text-white/90"
                }`}
              >
                <Icon name={item.icon} className={`h-[18px] w-[18px] ${active ? "text-brand-300" : ""}`} />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="mt-6">
        {viewer.isDemo ? (
          <div className="rounded-2xl border border-amber-400/25 bg-gradient-to-br from-amber-400/12 to-fuchsia-500/10 p-3">
            <p className="text-xs font-semibold text-amber-200">🧪 Modo demo</p>
            <p className="mt-1 text-[11px] leading-relaxed text-white/55">
              Datos compartidos con cualquiera que pase por aquí.
            </p>
            <Link
              href="/registro"
              className="btn btn-primary mt-3 w-full whitespace-normal text-center leading-snug"
            >
              Salir de la demo y crear mi cuenta
            </Link>
            <Link
              href="/entrar"
              className="mt-2 block text-center text-[11px] font-medium text-white/55 hover:text-white"
            >
              Ya tengo cuenta · Entrar
            </Link>
          </div>
        ) : (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <Link href="/ajustes" className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-emerald-500 text-sm font-bold">
                {initials(viewer.username)}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{viewer.username}</span>
                <span className="block text-[10px] text-white/45">🔑 OAuth2 · sin cookies</span>
              </span>
            </Link>
            <div className="mt-3"><LogoutButton label="Cerrar sesión" className="w-full" /></div>
          </div>
        )}
        <p className="mt-4 px-2 text-[10px] leading-relaxed text-white/30">
          yafta v2 · Yet Another Finance Tracking App
        </p>
      </div>
    </aside>
  );
}

export function MobileNav() {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#070a12]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
      <div className="mx-auto grid max-w-lg grid-cols-5">
        {MOBILE_NAV.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium transition ${
                active ? "text-brand-300" : "text-white/45"
              }`}
            >
              <Icon name={item.icon} className="h-5 w-5" />
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function MobileHeader({ viewer }: { viewer: ShellViewer }) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/8 bg-[#070a12]/85 px-4 py-3 backdrop-blur-xl lg:hidden">
      <div className="flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2">
          <Logo className="h-8 w-8" />
          <span className="text-base font-semibold tracking-tight">yafta</span>
        </Link>
        {viewer.isDemo ? (
          <Link href="/registro" className="btn btn-primary !px-3 !py-1.5 !text-[11px]">
            Crear mi cuenta
          </Link>
        ) : (
          <div className="flex items-center gap-2">
            <Link href="/ajustes" className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-emerald-500 text-xs font-bold">
              {initials(viewer.username)}
            </Link>
            <LogoutButton variant="icon" label="Cerrar sesión" iconOnly />
          </div>
        )}
      </div>
    </header>
  );
}

export function DemoBanner() {
  const pathname = usePathname();
  if (pathname.startsWith("/registro") || pathname.startsWith("/entrar")) return null;
  return (
    <div className="border-b border-amber-400/20 bg-gradient-to-r from-amber-500/15 via-fuchsia-500/10 to-indigo-500/15">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 sm:px-6">
        <p className="min-w-0 flex-1 text-sm text-amber-50/90">
          <span className="mr-1.5">🧪</span>
          <b>Estás en la demo compartida.</b>{" "}
          <span className="text-amber-50/65">
            Lo que borres o cambies aquí lo verá el siguiente visitante.
          </span>
        </p>
        <div className="flex items-center gap-2">
          <Link href="/entrar" className="btn btn-ghost !py-1.5">
            <Icon name="login" className="h-4 w-4" />
            Entrar
          </Link>
          <Link href="/registro" className="btn btn-primary !py-1.5">
            Salir de la demo y crear mi cuenta
            <Icon name="right" className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
