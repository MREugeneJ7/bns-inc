"use client";

import { AppLink as Link } from "@/components/AppLink";
import { useEffect, useState, type FormEvent } from "react";


export type CryptoParams = {
  memoryKiB: number;
  timeCost: number;
  parallelism: number;
  minMs: number;
};

type Receipt = {
  kdf: string;
  memoryKiB: number;
  timeCost: number;
  parallelism: number;
  cipher: string;
  kdfMs: number;
  totalMs: number;
  queued: number;
};

const MESSAGES = [
  "Doing very important stuff…",
  "Decrypting your finances…",
  "Decrypting the cryptography itself…",
  "Allocating 1 GiB of RAM for one (1) password…",
  "Argon2id is stirring the memory soup…",
  "Sealing your password hash with ChaCha20-Poly1305…",
  "Encrypting the encryption, just in case…",
  "Asking the CPU to please stay calm…",
];

function memLabel(kib: number) {
  if (kib >= 1_048_576) return `${+(kib / 1_048_576).toFixed(2)} GiB`;
  return `${Math.round(kib / 1024)} MiB`;
}

export function AuthForm({ mode, params }: { mode: "signup" | "login"; params: CryptoParams }) {
  const [phase, setPhase] = useState<"idle" | "working" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (phase !== "idle") return;
    const form = new FormData(event.currentTarget);
    const username = String(form.get("username") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const displayName = String(form.get("displayName") ?? "").trim();

    if (mode === "signup" && password !== String(form.get("confirm") ?? "")) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    setError(null);
    setBlocked(false);
    setPhase("working");
    try {
      // One round trip: the server hashes the password (Argon2id 1 GiB, ~5 s)
      // and answers with the OAuth2 tokens. If JS is unavailable, the same
      // endpoint accepts the plain form POST and redirects on its own.
      const response = await fetch(mode === "signup" ? "/api/auth/signup" : "/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ username, password, displayName }),
        credentials: "same-origin",
        cache: "no-store",
      });
      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        receipt?: Receipt;
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
      } | null;

      if (!response.ok || !data?.access_token) {
        setPhase("idle");
        setError(data?.error ?? `El servidor respondió ${response.status}.`);
        return;
      }
      if (data.receipt) setReceipt(data.receipt);

      // Tokens live client-side (localStorage + sessionStorage); the access
      // token also travels in the URL as ?at=… . No cookies, ever.
      const stored = {
        accessToken: String(data.access_token),
        refreshToken: String(data.refresh_token ?? ""),
        expiresAt: Date.now() + Number(data.expires_in ?? 0) * 1000,
        scope: "finances",
        clientId: "yafta-web",
      };
      try {
        window.localStorage.setItem("yafta.oauth.v1", JSON.stringify(stored));
        window.sessionStorage.setItem("yafta.oauth.v1", JSON.stringify(stored));
      } catch {
        /* storage blocked: the URL still carries the token */
      }

      setPhase("done");
      setTimeout(() => {
        const params = new URLSearchParams({ at: String(data.access_token) });
        if (mode === "signup") params.set("hola", "1");
        window.location.assign(`/?${params.toString()}`);
      }, 700);
    } catch {
      setPhase("idle");
      setError("No se pudo contactar con el servidor.");
    }
  }

  return (
    <>
      <form
        onSubmit={handleSubmit}
        method="post"
        action={mode === "signup" ? "/api/auth/signup" : "/api/auth/login"}
        className="space-y-4"
      >
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-white/45">
            Usuario
          </span>
          <input
            name="username"
            required
            minLength={3}
            maxLength={32}
            pattern="[A-Za-z0-9][A-Za-z0-9_.\-]{2,31}"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="ej. ada.lovelace"
            className="field"
          />
        </label>
        {mode === "signup" && (
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-white/45">
              ¿Cómo te llamamos? <span className="normal-case tracking-normal text-white/30">(opcional)</span>
            </span>
            <input name="displayName" maxLength={40} placeholder="Ada" className="field" />
          </label>
        )}
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-white/45">
            Contraseña
          </span>
          <input
            name="password"
            type="password"
            required
            minLength={8}
            maxLength={256}
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            placeholder="mínimo 8 caracteres"
            className="field"
          />
        </label>
        {mode === "signup" && (
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-white/45">
              Repite la contraseña
            </span>
            <input
              name="confirm"
              type="password"
              required
              minLength={8}
              maxLength={256}
              autoComplete="new-password"
              className="field"
            />
          </label>
        )}

        {error && (
          <p className="wiggle rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
            {error}
          </p>
        )}
        {blocked && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">
            Tu cuenta y tus tokens OAuth2 están listos, pero el navegador ha bloqueado la cookie de
            sesión dentro de esta vista previa (iframe).{" "}
            <a href="/entrar" target="_blank" rel="noreferrer" className="font-semibold underline">
              Abre yafta en una pestaña nueva
            </a>{" "}
            y entra allí.
          </div>
        )}

        <button type="submit" disabled={phase !== "idle"} className="btn btn-primary w-full !py-3 !text-sm">
          {mode === "signup" ? "Crear mi cuenta (tardará ~5 s, a propósito)" : "Entrar (tardará ~5 s, a propósito)"}
        </button>
        <p className="text-center text-xs text-white/45">
          {mode === "signup" ? (
            <>
              ¿Ya tienes cuenta?{" "}
              <Link href="/entrar" className="font-semibold text-brand-300 hover:underline">
                Entrar
              </Link>
            </>
          ) : (
            <>
              ¿Aún no tienes cuenta?{" "}
              <Link href="/registro" className="font-semibold text-brand-300 hover:underline">
                Crear una
              </Link>
            </>
          )}
          {" · "}
          <Link href="/" className="hover:underline">
            Volver a la demo
          </Link>
        </p>
      </form>

      {phase !== "idle" && <CryptoOverlay phase={phase} params={params} receipt={receipt} />}
    </>
  );
}

function CryptoOverlay({
  phase,
  params,
  receipt,
}: {
  phase: "working" | "done";
  params: CryptoParams;
  receipt: Receipt | null;
}) {
  const [index, setIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (phase !== "working") return;
    const started = performance.now();
    const tick = setInterval(() => setElapsed(performance.now() - started), 100);
    const rotate = setInterval(() => setIndex((i) => (i + 1) % MESSAGES.length), 1300);
    return () => {
      clearInterval(tick);
      clearInterval(rotate);
    };
  }, [phase]);

  const expected = Math.max(params.minMs, 1000) + 400;
  const progress = phase === "done" ? 1 : Math.min(elapsed / expected, 0.97);
  const message = phase === "done" ? "Done. Your finances are now absurdly safe. ✨" : MESSAGES[index];

  return (
    <div
      className="fixed inset-0 z-[70] grid place-items-center bg-[#04060b]/92 p-6 backdrop-blur-md"
      role="status"
      aria-live="polite"
    >
      <div className="w-full max-w-md text-center">
        <div className="relative mx-auto h-32 w-32">
          <div
            className="absolute inset-0 rounded-full border-[5px] border-white/5 border-t-indigo-400"
            style={{ animation: "yafta-orbit 1.1s linear infinite" }}
          />
          <div
            className="absolute inset-[14px] rounded-full border-[5px] border-white/5 border-b-fuchsia-400"
            style={{ animation: "yafta-orbit 1.7s linear infinite reverse" }}
          />
          <div
            className="absolute inset-[28px] rounded-full border-[5px] border-white/5 border-l-emerald-400"
            style={{ animation: "yafta-orbit 2.4s linear infinite" }}
          />
          <div className="absolute inset-0 grid place-items-center text-3xl">
            {phase === "done" ? "🔓" : "🔐"}
          </div>
        </div>

        <p key={message} className="rise mt-8 min-h-[3.5rem] text-xl font-semibold tracking-tight">
          {message}
        </p>

        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-400 via-fuchsia-400 to-emerald-400 transition-[width] duration-200"
            style={{ width: `${progress * 100}%` }}
          />
        </div>

        <p className="num mt-3 font-mono text-[11px] text-white/45">
          argon2id · m={memLabel(params.memoryKiB)} · t={params.timeCost} · p={params.parallelism}
          {"  →  "}ChaCha20-Poly1305
        </p>
        <p className="num mt-1 text-xs text-white/35">
          {phase === "done" && receipt
            ? `Argon2id tardó ${(receipt.kdfMs / 1000).toFixed(2)} s · total ${(receipt.totalMs / 1000).toFixed(2)} s`
            : `${(elapsed / 1000).toFixed(1)} s · ${memLabel(params.memoryKiB)} de RAM reservada solo para ti`}
        </p>
      </div>
    </div>
  );
}
