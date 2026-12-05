import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppLink as Link } from "@/components/AppLink";
import { DemoBanner, MobileHeader, MobileNav, Sidebar } from "@/components/AppShell";
import { Icon, Logo } from "@/components/Icons";
import { TokenKeeper } from "@/components/TokenKeeper";
import { getSessionStatus } from "@/lib/session";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "yafta · Yet Another Finance Tracking App",
  description:
    "yafta: cuentas, movimientos, presupuestos y objetivos. Contraseñas con Argon2id (1 GiB) y sesión OAuth2 sin cookies: tokens en localStorage y en la URL.",
};

/** Runs before the body paints: if we have a stored token and the URL lost it,
 *  restore `?at=…` immediately so the server renders the right account. */
const PRE_PAINT_TOKEN_SCRIPT = `(function(){try{
  var p=new URLSearchParams(location.search);
  if(p.get('at'))return;
  var raw=localStorage.getItem('yafta.oauth.v1')||sessionStorage.getItem('yafta.oauth.v1');
  if(!raw)return;
  var t=JSON.parse(raw).accessToken;
  if(!t)return;
  p.set('at',t);
  location.replace(location.pathname+'?'+p.toString()+location.hash);
}catch(e){}})();`;

export default async function RootLayout({ children }: { children: ReactNode }) {
  const status = await getSessionStatus();
  const viewer = status.viewer;
  const shell = { username: viewer.username, isDemo: viewer.isDemo };

  return (
    <html lang="es">
      <head>
        <script dangerouslySetInnerHTML={{ __html: PRE_PAINT_TOKEN_SCRIPT }} />
        <meta name="yafta-user-id" content={String(viewer.userId)} />
      </head>
      <body className="antialiased">
        {status.invalid ? (
          <div className="grid min-h-dvh place-items-center px-4">
            <div className="panel w-full max-w-lg p-6 text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-rose-500/15 text-2xl">
                🔐
              </span>
              <h1 className="mt-4 text-xl font-semibold tracking-tight">
                Tu sesión ha caducado (y no voy a fingir que eres la demo)
              </h1>
              <p className="mt-2 text-sm text-white/60">
                El token que viaja en la URL ya no es válido: caducó a las 12 h, se revocó al cerrar
                sesión o venía manipulado. Antes te mostraba silenciosamente la cuenta demo compartida,
                con la confusión que imaginas; ahora te lo digo a la cara.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <Link href="/entrar" className="btn btn-primary">
                  <Icon name="login" className="h-4 w-4" />
                  Volver a entrar
                </Link>
                <Link href="/" className="btn btn-ghost">
                  Seguir como demo
                </Link>
              </div>
              <p className="mt-4 flex items-center justify-center gap-2 text-[11px] text-white/40">
                <Logo className="h-4 w-4" /> Tus datos siguen intactos: nadie ha tocado tu cuenta.
              </p>
            </div>
          </div>
        ) : (
          <div className="lg:grid lg:grid-cols-[248px_1fr]">
            <Sidebar viewer={shell} />
            <div className="min-w-0">
              <MobileHeader viewer={shell} />
              {viewer.isDemo && <DemoBanner />}
              <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-5 sm:px-6 lg:pb-14 lg:pt-8">
                {children}
              </main>
            </div>
          </div>
        )}
        <MobileNav />
        <TokenKeeper />
      </body>
    </html>
  );
}
