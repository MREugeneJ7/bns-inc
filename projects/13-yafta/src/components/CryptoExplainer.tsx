import { ARGON2_CONFIG } from "@/lib/crypto-config";
import { formatKiB } from "@/lib/format";

export function CryptoExplainer() {
  const steps = [
    {
      icon: "🧠",
      title: "Argon2id con 1 GiB de RAM",
      text: `Tu contraseña se deriva con Argon2id: m = ${formatKiB(ARGON2_CONFIG.memoryKiB)}, t = ${ARGON2_CONFIG.timeCost}, p = ${ARGON2_CONFIG.parallelism}. Unos 5 segundos de cómputo. Para ti es una espera; para quien intente romperla, una eternidad.`,
    },
    {
      icon: "🔏",
      title: "El hash se cifra con ChaCha20-Poly1305",
      text: "El resultado de Argon2id no se guarda tal cual: se sella con ChaCha20-Poly1305 (clave de 256 bits derivada con HKDF-SHA256 y tu usuario como dato asociado). Sin la clave del servidor, la base de datos no sirve de nada.",
    },
    {
      icon: "🔑",
      title: "Sesión OAuth2 casera",
      text: "Tras verificar tu contraseña, /oauth/token emite un access token (12 h) y un refresh token (30 días), guardados en la base de datos como hash SHA-256. Tus tokens viven en localStorage; la cookie solo transporta el access token y se renueva sola. Cerrar sesión revoca el token de verdad.",
    },
    {
      icon: "⏳",
      title: "Mínimo 5 segundos, siempre",
      text: "Exista o no el usuario, la respuesta tarda lo mismo: así nadie puede adivinar qué cuentas existen midiendo tiempos. Mientras tanto, un spinner te cuenta cosas muy importantes.",
    },
  ];
  return (
    <aside className="panel p-6">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-300">Seguridad absurdamente seria</p>
      <h2 className="mt-1 text-lg font-semibold">Lo que pasa cuando pulsas el botón</h2>
      <ol className="mt-5 space-y-4">
        {steps.map((step, index) => (
          <li key={step.title} className="flex gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/8 text-lg">{step.icon}</span>
            <div>
              <p className="text-sm font-semibold">
                <span className="mr-1.5 text-white/35">{index + 1}.</span>
                {step.title}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-white/55">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </aside>
  );
}
