import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { CryptoExplainer } from "@/components/CryptoExplainer";
import { Logo } from "@/components/Icons";
import { ARGON2_CONFIG } from "@/lib/crypto-config";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  if (await getSessionUser()) redirect("/");
  return (
    <div className="mx-auto grid max-w-5xl gap-5 lg:grid-cols-[1.1fr_1fr] lg:items-start">
      <section className="panel p-6 sm:p-8">
        <Logo className="h-11 w-11" />
        <h1 className="mt-4 text-3xl font-semibold tracking-tight">Sal de la demo. Crea tu cuenta.</h1>
        <p className="mt-2 text-sm text-white/55">
          Tus datos, solo tuyos. Empiezas con categorías listas y una cuenta vacía; la demo compartida se queda
          donde estaba.
        </p>
        <div className="mt-6">
          <AuthForm mode="signup" params={ARGON2_CONFIG} />
        </div>
      </section>
      <CryptoExplainer />
    </div>
  );
}
