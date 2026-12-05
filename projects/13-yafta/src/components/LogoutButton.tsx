"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./Icons";
import { getCurrentToken, signOut } from "./TokenKeeper";
import {
  DONE_FAREWELL,
  INITIAL_FAREWELL_LINES,
  LOGOUT_SLEEP_MS,
  buildFarewellMessages,
  type FarewellLine,
  type ProfileSnapshot,
} from "@/lib/farewell";

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const ROTATE_MS = 1_250;

export function LogoutButton({
  variant = "ghost",
  label = "Cerrar sesión",
  iconOnly = false,
  className = "",
}: {
  variant?: "ghost" | "icon";
  label?: string;
  iconOnly?: boolean;
  className?: string;
}) {
  const [phase, setPhase] = useState<"idle" | "working" | "done">("idle");
  const [lines, setLines] = useState<FarewellLine[]>(INITIAL_FAREWELL_LINES);
  const [totalMs, setTotalMs] = useState<number>(LOGOUT_SLEEP_MS);
  const busyRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  async function handleLogout() {
    if (busyRef.current) return;
    busyRef.current = true;
    setLines(INITIAL_FAREWELL_LINES);
    setPhase("working");

    const started = performance.now();
    const token = getCurrentToken();

    // Fetch the user's real sins while the annoying sleep ticks away.
    // The session stays completely untouched until all 5,000 ms finish.
    const profilePromise = (async () => {
      const controller = new AbortController();
      const abortTimer = setTimeout(() => controller.abort(), 1_200);
      try {
        const res = await fetch("/api/profile", {
          headers: token ? { authorization: `Bearer ${token}`, accept: "application/json" } : { accept: "application/json" },
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json().catch(() => null)) as ProfileSnapshot | null;
        if (mountedRef.current && data?.ok) {
          setLines(buildFarewellMessages(data));
        }
      } catch {
        /* fallback lines are already loaded */
      } finally {
        clearTimeout(abortTimer);
      }
    })();

    // Pure, pointless 5-second sleep for UX symmetry with Argon2id login.
    await Promise.all([profilePromise, sleep(LOGOUT_SLEEP_MS)]);
    const remaining = LOGOUT_SLEEP_MS - (performance.now() - started);
    if (remaining > 0) await sleep(remaining);

    // Only NOW do we actually revoke the OAuth2 token and wipe storage.
    await signOut({ redirect: false });

    if (mountedRef.current) {
      setTotalMs(Math.round(performance.now() - started));
      setPhase("done");
    }

    await sleep(650);
    window.location.assign("/");
  }

  return (
    <>
      <button
        type="button"
        disabled={phase !== "idle"}
        onClick={handleLogout}
        className={
          variant === "icon"
            ? `grid h-8 w-8 place-items-center rounded-xl border border-white/10 text-white/60 transition hover:text-white ${className}`
            : `btn btn-ghost ${className}`
        }
        title={`${label} (tardará 5 s de puro rencor)`}
        aria-label={label}
      >
        {phase !== "idle" ? (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/25 border-t-rose-300" />
        ) : (
          <Icon name="logout" className="h-4 w-4" />
        )}
        {!iconOnly && label}
      </button>

      {phase !== "idle" &&
        typeof document !== "undefined" &&
        createPortal(
          <LogoutOverlay phase={phase} lines={lines} totalMs={totalMs} />,
          document.body,
        )}
    </>
  );
}

function LogoutOverlay({
  phase,
  lines,
  totalMs,
}: {
  phase: "working" | "done";
  lines: FarewellLine[];
  totalMs: number;
}) {
  const [index, setIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    if (phase !== "working") return;
    const started = performance.now();
    const tick = setInterval(() => {
      setElapsed(Math.min(performance.now() - started, LOGOUT_SLEEP_MS));
    }, 80);
    const rotate = setInterval(() => {
      setIndex((i) => i + 1);
    }, ROTATE_MS);
    return () => {
      clearInterval(tick);
      clearInterval(rotate);
    };
  }, [phase]);

  const current = phase === "done" ? DONE_FAREWELL : lines[index % lines.length] ?? INITIAL_FAREWELL_LINES[0];
  const progress = phase === "done" ? 1 : Math.min(elapsed / LOGOUT_SLEEP_MS, 0.99);

  return (
    <div
      className="fixed inset-0 z-[80] grid place-items-center bg-[#04060b]/94 p-6 backdrop-blur-md"
      role="status"
      aria-live="polite"
      aria-label="Cerrando sesión"
    >
      <div className="w-full max-w-lg text-center">
        {/* Evil-twin reverse orbits matching AuthForm's CryptoOverlay */}
        <div className="relative mx-auto h-32 w-32">
          <div
            className="absolute inset-0 rounded-full border-[5px] border-white/5 border-t-rose-400"
            style={{ animation: "yafta-orbit 1.1s linear infinite reverse" }}
          />
          <div
            className="absolute inset-[14px] rounded-full border-[5px] border-white/5 border-b-fuchsia-400"
            style={{ animation: "yafta-orbit 1.7s linear infinite" }}
          />
          <div
            className="absolute inset-[28px] rounded-full border-[5px] border-white/5 border-l-amber-400"
            style={{ animation: "yafta-orbit 2.4s linear infinite reverse" }}
          />
          <div className="absolute inset-0 grid place-items-center text-3xl">
            <span key={current.emoji} className="rise">
              {current.emoji}
            </span>
          </div>
        </div>

        <p
          key={current.text}
          className="rise mt-8 flex min-h-[4.25rem] items-center justify-center text-xl font-semibold leading-snug tracking-tight text-white"
        >
          “{current.text}”
        </p>

        <p
          key={`proof-${current.proof}`}
          className="num rise mt-1 inline-block rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-0.5 font-mono text-[11px] text-rose-200/80"
        >
          {current.proof}
        </p>

        <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-rose-400 via-fuchsia-400 to-amber-400 transition-[width] duration-150"
            style={{ width: `${progress * 100}%` }}
          />
        </div>

        <p className="num mt-3 font-mono text-[11px] text-white/45">
          sleep({LOGOUT_SLEEP_MS}) · m=0 B · t=puro rencor · p=1{"  →  "}
          {phase === "done" ? "POST /oauth/revoke ✓" : "no-op"}
        </p>
        <p className="num mt-1 text-xs text-white/35">
          {phase === "done"
            ? `${(totalMs / 1000).toFixed(2)} s perdidos con éxito · ya estás fuera`
            : `${(elapsed / 1000).toFixed(1)} s / ${(LOGOUT_SLEEP_MS / 1000).toFixed(1)} s · no estoy haciendo nada, pero la sesión sigue abierta hasta el final`}
        </p>
      </div>
    </div>
  );
}
