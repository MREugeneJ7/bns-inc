import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { SILLYBOT_COMMIT, SILLYOS_META, V64_COMMIT } from "../sillyos/assets";
import { createSillyOSWorker, loadSillyOSAssets, type SillyOSWorkerEvent } from "../sillyos/loader";
import Icon from "./Icon";

type VmStatus = "idle" | "loading" | "booting" | "ready" | "timeout" | "halted" | "stopped" | "error";

interface TerminalChunk {
  id: number;
  origin: "guest" | "echo";
  text: string;
}

const DEFAULT_BOOT_TIMEOUT_S = 90;
const RAM_OPTIONS = [
  { mib: 640, label: "640 MiB (shell)" },
  { mib: 768, label: "768 MiB (recomendado)" },
  { mib: 1024, label: "1024 MiB (más margen)" },
] as const;

const QUICK_COMMANDS: { cmd: string; hint?: string }[] = [
  { cmd: "help" },
  { cmd: "ls" },
  { cmd: "ls /bin" },
  { cmd: "cat examples/hello.silly" },
  { cmd: "mem" },
  { cmd: "compile /examples/hello.silly /tmp/hello.elf", hint: "~55 s" },
  { cmd: "run /tmp/hello.elf", hint: "~12 s" },
  { cmd: "halt" },
];

function fmtBytes(n: number): string {
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MiB`;
  if (n >= 1024) return `${(n / 1024).toFixed(1)} KiB`;
  return `${n} B`;
}

export default function SillyOSDemo() {
  const [status, setStatus] = useState<VmStatus>("idle");
  const [detail, setDetail] = useState("Máquina apagada. Pulse «Arrancar SillyOS» para iniciar la emulación.");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [memoryMiB, setMemoryMiB] = useState<number>(768);
  const [chunks, setChunks] = useState<TerminalChunk[]>([]);
  const [line, setLine] = useState("");
  const [localEcho, setLocalEcho] = useState(true);
  const [elapsedS, setElapsedS] = useState(0);
  const [bootTimeoutS, setBootTimeoutS] = useState(DEFAULT_BOOT_TIMEOUT_S);
  const [bootDurationS, setBootDurationS] = useState<number | null>(null);
  const [rxBytes, setRxBytes] = useState(0);
  const [exitCode, setExitCode] = useState<number | null>(null);
  const [awaitingPrompt, setAwaitingPrompt] = useState(false);
  const [cmdElapsedS, setCmdElapsedS] = useState(0);
  const [copied, setCopied] = useState(false);

  const workerRef = useRef<Worker | null>(null);
  const runIdRef = useRef(0);
  const chunkIdRef = useRef(0);
  const guestTailRef = useRef("");
  const reachedPromptRef = useRef(false);
  const bootStartRef = useRef<number | null>(null);
  const cmdStartRef = useRef<number | null>(null);
  const bootTimeoutRef = useRef(DEFAULT_BOOT_TIMEOUT_S);
  const statusRef = useRef<VmStatus>("idle");
  const termRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const historyRef = useRef<string[]>([]);
  const historyIdxRef = useRef(-1);

  statusRef.current = status;
  bootTimeoutRef.current = bootTimeoutS;

  const isVmAlive = status === "loading" || status === "booting" || status === "ready" || status === "timeout";
  const canSend = status === "booting" || status === "ready" || status === "timeout";

  const appendChunk = useCallback((origin: "guest" | "echo", text: string) => {
    if (!text) return;
    setChunks((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.origin === origin) {
        const next = prev.slice(0, -1);
        next.push({ id: last.id, origin, text: last.text + text });
        return next;
      }
      return [...prev, { id: ++chunkIdRef.current, origin, text }];
    });
  }, []);

  // Auto-scroll terminal to bottom on new output.
  useEffect(() => {
    const el = termRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chunks]);

  // Boot & command elapsed timer + visible boot timeout check.
  useEffect(() => {
    if (!isVmAlive) return;
    const id = window.setInterval(() => {
      const now = performance.now();
      if (bootStartRef.current !== null && !reachedPromptRef.current) {
        const sec = (now - bootStartRef.current) / 1000;
        setElapsedS(sec);
        if (sec >= bootTimeoutRef.current && (statusRef.current === "loading" || statusRef.current === "booting")) {
          setStatus("timeout");
          setDetail(`Sin prompt «sillysh> » tras ${Math.round(bootTimeoutRef.current)} s.`);
        }
      }
      if (cmdStartRef.current !== null) {
        setCmdElapsedS((now - cmdStartRef.current) / 1000);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [isVmAlive]);

  const destroyWorker = useCallback(() => {
    runIdRef.current += 1;
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }
    bootStartRef.current = null;
    cmdStartRef.current = null;
    setAwaitingPrompt(false);
    setCmdElapsedS(0);
  }, []);

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  const boot = useCallback(async () => {
    destroyWorker();
    const runId = runIdRef.current + 1;
    runIdRef.current = runId;
    guestTailRef.current = "";
    reachedPromptRef.current = false;
    bootStartRef.current = performance.now();
    cmdStartRef.current = null;
    historyIdxRef.current = -1;

    setChunks([]);
    setRxBytes(0);
    setExitCode(null);
    setErrorMsg(null);
    setElapsedS(0);
    setBootDurationS(null);
    setBootTimeoutS(DEFAULT_BOOT_TIMEOUT_S);
    setAwaitingPrompt(false);
    setCmdElapsedS(0);
    setStatus("loading");
    setDetail("Preparando artefactos embebidos…");

    try {
      const assets = await loadSillyOSAssets((msg) => {
        if (runIdRef.current === runId) setDetail(msg);
      });
      if (runIdRef.current !== runId) return;

      const w = createSillyOSWorker();
      workerRef.current = w;

      w.onmessage = (e: MessageEvent<SillyOSWorkerEvent>) => {
        const msg = e.data;
        if (msg.runId !== runIdRef.current) return;

        if (msg.type === "status") {
          setDetail(msg.detail);
          if (msg.stage === "booting" && !reachedPromptRef.current && statusRef.current !== "timeout") {
            setStatus("booting");
          }
          return;
        }

        if (msg.type === "serial") {
          const clean = msg.text.replace(/\r\n/g, "\n");
          setRxBytes((n) => n + msg.byteCount);
          appendChunk("guest", clean);

          // Track only genuine guest bytes for prompt detection.
          guestTailRef.current = (guestTailRef.current + clean).slice(-64);
          if (guestTailRef.current.endsWith("sillysh> ")) {
            if (!reachedPromptRef.current) {
              reachedPromptRef.current = true;
              const dur = bootStartRef.current !== null ? (performance.now() - bootStartRef.current) / 1000 : null;
              setBootDurationS(dur);
              setStatus("ready");
              setDetail("Consola serie COM1 (0x3F8) conectada a sillysh.");
              setErrorMsg(null);
              requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
            } else if (statusRef.current === "timeout") {
              setStatus("ready");
            }
            cmdStartRef.current = null;
            setAwaitingPrompt(false);
            setCmdElapsedS(0);
          }
          return;
        }

        if (msg.type === "halted") {
          workerRef.current?.terminate();
          workerRef.current = null;
          bootStartRef.current = null;
          cmdStartRef.current = null;
          setAwaitingPrompt(false);
          setExitCode(msg.exitCode);
          setStatus("halted");
          const codeHex = msg.exitCode !== null ? `0x${msg.exitCode.toString(16).padStart(2, "0")}` : "desconocido";
          setDetail(`Sistema detenido vía puerto 0xF4 (isa-debug-exit, código ${codeHex}). Memoria liberada.`);
          return;
        }

        if (msg.type === "stopped") {
          if (statusRef.current !== "halted" && statusRef.current !== "error") {
            setStatus("stopped");
            setDetail("Emulador detenido.");
          }
          return;
        }

        if (msg.type === "error") {
          workerRef.current?.terminate();
          workerRef.current = null;
          bootStartRef.current = null;
          cmdStartRef.current = null;
          setAwaitingPrompt(false);
          setStatus("error");
          setErrorMsg(msg.message);
          setDetail("Fallo del emulador.");
        }
      };

      w.onerror = (ev) => {
        if (runId !== runIdRef.current) return;
        workerRef.current?.terminate();
        workerRef.current = null;
        bootStartRef.current = null;
        cmdStartRef.current = null;
        setAwaitingPrompt(false);
        setStatus("error");
        setErrorMsg(ev.message || "Error inesperado en el Web Worker de v64.");
        setDetail("Fallo del Worker.");
      };

      // Transfer fresh copies so cachedAssets stays intact for instant restarts.
      const libCopy = assets.libBytes.slice(0);
      const vgaCopy = assets.vgaBytes.slice(0);
      const wasmCopy = assets.wasmBytes.slice(0);
      const kernelCopy = assets.kernelBytes.slice(0);
      const initrdCopy = assets.initrdBytes.slice(0);

      w.postMessage(
        {
          type: "boot",
          runId,
          memoryMiB,
          libBytes: libCopy,
          vgaBytes: vgaCopy,
          wasmBytes: wasmCopy,
          kernelBytes: kernelCopy,
          initrdBytes: initrdCopy,
        },
        [libCopy, vgaCopy, wasmCopy, kernelCopy, initrdCopy],
      );
    } catch (err) {
      if (runIdRef.current !== runId) return;
      const msg = err instanceof Error ? err.message : String(err);
      setStatus("error");
      setErrorMsg(msg);
      setDetail("No se pudieron cargar los artefactos de SillyOS.");
    }
  }, [appendChunk, destroyWorker, memoryMiB]);

  const stop = useCallback(() => {
    destroyWorker();
    setStatus("stopped");
    setDetail("Emulador detenido por el usuario. Memoria Wasm liberada.");
  }, [destroyWorker]);

  const extendTimeout = useCallback(() => {
    setBootTimeoutS((s) => s + 60);
    setStatus("booting");
    setDetail("Esperando al kernel (timeout ampliado +60 s)…");
  }, []);

  const sendLine = useCallback(
    (raw: string) => {
      const w = workerRef.current;
      if (!w || !canSend) return;
      const trimmed = raw.replace(/\r?\n/g, "");
      if (trimmed.length > 0) {
        const hist = historyRef.current;
        if (hist[hist.length - 1] !== trimmed) hist.push(trimmed);
      }
      historyIdxRef.current = -1;
      if (localEcho) appendChunk("echo", `${trimmed}\n`);
      guestTailRef.current = "";
      cmdStartRef.current = performance.now();
      setAwaitingPrompt(true);
      setCmdElapsedS(0);
      w.postMessage({ type: "serial", runId: runIdRef.current, data: `${trimmed}\n` });
    },
    [appendChunk, canSend, localEcho],
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSend) return;
    sendLine(line);
    setLine("");
  };

  const handleInputKey = (e: KeyboardEvent<HTMLInputElement>) => {
    const hist = historyRef.current;
    if (e.key === "ArrowUp" && hist.length > 0) {
      e.preventDefault();
      const next = historyIdxRef.current < 0 ? hist.length - 1 : Math.max(0, historyIdxRef.current - 1);
      historyIdxRef.current = next;
      setLine(hist[next]);
    } else if (e.key === "ArrowDown" && historyIdxRef.current >= 0) {
      e.preventDefault();
      const next = historyIdxRef.current + 1;
      if (next >= hist.length) {
        historyIdxRef.current = -1;
        setLine("");
      } else {
        historyIdxRef.current = next;
        setLine(hist[next]);
      }
    }
  };

  const copyTranscript = async () => {
    const text = chunks.map((c) => c.text).join("");
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const el = document.createElement("textarea");
      el.value = text;
      document.body.append(el);
      el.select();
      document.execCommand("copy");
      el.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const statusLabel: Record<VmStatus, string> = {
    idle: "Apagado",
    loading: "Cargando",
    booting: "Arrancando",
    ready: "En línea",
    timeout: "Timeout",
    halted: "Halted",
    stopped: "Detenido",
    error: "Error",
  };

  const bootPct = Math.min(100, (elapsedS / bootTimeoutS) * 100);

  return (
    <section id="sillyos" className="section-shell sillyos-section" aria-label="Demo de SillyOS bare-metal">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Sección V · Entorno Bare-Metal</p>
          <h2>SillyOS v0.5 en el navegador</h2>
          <p>
            Unikernel real x86-64 escrito en Silly Bot (<code>--freestanding</code>), arrancado mediante Multiboot1
            con transición de 32 bits a <em>long mode</em> y <code>initrd.tar</code> USTAR. Se ejecuta íntegramente
            en el navegador sobre <strong>v64</strong> (emulador de CPU x86-64 y dispositivos en WebAssembly), sin
            servidor, sin CDN y sin emular syscalls en JavaScript.
          </p>
        </div>
        <span className="runtime-badge"><span /> v64 x86_64 · COM1 0x3F8</span>
      </div>

      <div className="sillyos-frame">
        <div className="sillyos-toolbar">
          <div className="sillyos-controls">
            {!isVmAlive ? (
              <button type="button" className="sillyos-btn primary" onClick={boot}>
                <Icon name="play" size={15} />
                {status === "idle" ? "Arrancar SillyOS" : "Arrancar de nuevo"}
              </button>
            ) : (
              <button type="button" className="sillyos-btn danger" onClick={stop}>
                <Icon name="stop" size={14} />
                Detener
              </button>
            )}
            <button
              type="button"
              className="sillyos-btn"
              onClick={boot}
              disabled={status === "idle"}
              title="Termina el Worker actual, libera la RAM Wasm y vuelve a arrancar desde Multiboot1"
            >
              <Icon name="reset" size={15} />
              Reiniciar
            </button>
            <label className="sillyos-ram">
              <span>RAM</span>
              <select
                value={memoryMiB}
                onChange={(e) => setMemoryMiB(Number(e.target.value))}
                disabled={isVmAlive}
                aria-label="Memoria RAM de la máquina virtual"
              >
                {RAM_OPTIONS.map((o) => (
                  <option key={o.mib} value={o.mib}>{o.label}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="sillyos-tools">
            <label className="sillyos-echo-toggle" title="SillyOS no hace eco remoto en COM1; esta opción muestra localmente las líneas enviadas.">
              <input type="checkbox" checked={localEcho} onChange={(e) => setLocalEcho(e.target.checked)} />
              <span>Eco local</span>
            </label>
            <button type="button" className="sillyos-icon-btn" onClick={copyTranscript} disabled={chunks.length === 0} title="Copiar transcripción">
              <Icon name={copied ? "check" : "copy"} size={14} />
              <span>{copied ? "Copiado" : "Copiar"}</span>
            </button>
            <button type="button" className="sillyos-icon-btn" onClick={() => setChunks([])} disabled={chunks.length === 0} title="Limpiar vista de terminal">
              <Icon name="trash" size={14} />
              <span>Limpiar</span>
            </button>
          </div>
        </div>

        {(status === "loading" || status === "booting") && (
          <div className="sillyos-boot-bar" role="status" aria-live="polite">
            <div className="sillyos-boot-meta">
              <span><span className="spinner" /> {detail}</span>
              <span>{elapsedS.toFixed(1)} s / {bootTimeoutS} s</span>
            </div>
            <div className="sillyos-progress" aria-hidden="true">
              <div style={{ width: `${bootPct}%` }} />
            </div>
          </div>
        )}

        {status === "timeout" && (
          <div className="sillyos-alert warn" role="alert">
            <Icon name="alert" size={18} />
            <div>
              <strong>Timeout de arranque ({bootTimeoutS} s).</strong> No se ha recibido el prompt{" "}
              <code>sillysh&gt; </code> tras {elapsedS.toFixed(1)} s ({rxBytes} bytes recibidos por COM1). En equipos
              lentos el primer arranque puede tardar más; la CPU guest sigue ejecutándose en el Worker.
              <div className="sillyos-alert-actions">
                <button type="button" onClick={extendTimeout}>Seguir esperando (+60 s)</button>
                <button type="button" onClick={boot}>Reiniciar</button>
                <button type="button" onClick={stop}>Detener</button>
              </div>
            </div>
          </div>
        )}

        {status === "error" && errorMsg && (
          <div className="sillyos-alert err" role="alert">
            <Icon name="alert" size={18} />
            <div>
              <strong>Error de emulación:</strong> <code>{errorMsg}</code>
            </div>
          </div>
        )}

        <div className="sillyos-terminal" ref={termRef} role="log" aria-label="Salida serie COM1 de SillyOS" aria-live="polite">
          {chunks.length === 0 && status === "idle" ? (
            <div className="sillyos-standby">
              <Icon name="cpu" size={34} />
              <p>Terminal serie COM1 en espera</p>
              <span>
                Cadena de arranque real: <code>sillyos.elf</code> (Multiboot1, entrada <code>0x100010</code>) →{" "}
                <code>boot_stub.s</code> (paginación 2 MiB, EFER.LME, IA32_LSTAR) → kernel SillyOS →{" "}
                <code>initrd.tar</code> → <code>/bin/sillysh</code>.
              </span>
              <span className="sillyos-standby-note">
                Arranque típico: ~15–30 s en navegador de escritorio · reserva {memoryMiB} MiB de memoria WebAssembly
                en un Web Worker dedicado.
              </span>
            </div>
          ) : (
            <pre className="sillyos-serial-log">
              {chunks.map((c) => (
                <span
                  key={c.id}
                  data-origin={c.origin === "guest" ? "guest-serial" : "local-echo"}
                  className={c.origin === "echo" ? "serial-echo" : "serial-guest"}
                >
                  {c.text}
                </span>
              ))}
              {isVmAlive && <span className="serial-cursor" aria-hidden="true">█</span>}
            </pre>
          )}
        </div>

        <form className="sillyos-input-row" onSubmit={handleSubmit}>
          <span className="sillyos-input-label">COM1&nbsp;TX</span>
          <input
            ref={inputRef}
            type="text"
            value={line}
            onChange={(e) => setLine(e.target.value)}
            onKeyDown={handleInputKey}
            placeholder={canSend ? "Escriba un comando (p. ej. help, ls, cat examples/hello.silly) y pulse Enter…" : "Arranque SillyOS para enviar líneas por el puerto serie…"}
            aria-label="Enviar línea al puerto serie de SillyOS"
            disabled={!canSend}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
          />
          <button type="submit" disabled={!canSend}>
            <Icon name="send" size={14} />
            <span>Enviar</span>
          </button>
        </form>

        <div className="sillyos-quick" aria-label="Comandos rápidos de sillysh">
          <span className="sillyos-quick-label">Enviar:</span>
          {QUICK_COMMANDS.map((q) => (
            <button
              key={q.cmd}
              type="button"
              disabled={!canSend}
              onClick={() => sendLine(q.cmd)}
              title={`Enviar "${q.cmd}" por COM1`}
            >
              <code>{q.cmd}</code>
              {q.hint && <small>{q.hint}</small>}
            </button>
          ))}
        </div>

        <div className="sillyos-status">
          <div className="sillyos-status-left">
            <span className={`sillyos-dot ${status}`} />
            <strong>{statusLabel[status]}</strong>
            <span className="status-divider">/</span>
            <span>{detail}</span>
          </div>
          <div className="sillyos-status-right">
            {awaitingPrompt && <span className="sillyos-busy"><span className="spinner" /> ejecutando ({cmdElapsedS.toFixed(1)} s)</span>}
            {bootDurationS !== null && <span>boot {bootDurationS.toFixed(1)} s</span>}
            {exitCode !== null && <span>exit 0x{exitCode.toString(16).padStart(2, "0")}</span>}
            <span>RX {rxBytes} B</span>
            <span>RAM {memoryMiB} MiB</span>
          </div>
        </div>
      </div>

      <div className="sillyos-meta-grid">
        <div className="sillyos-meta-card">
          <h3>Artefactos y emulador (embebidos, sin CDN)</h3>
          <dl>
            <div>
              <dt>Emulador</dt>
              <dd><code>speedyHKjournalist/v64</code> @ <code>{V64_COMMIT.slice(0, 12)}</code> · BSD-2-Clause · <code>cpu_type: &quot;x86_64&quot;</code>, <code>bochs_vga</code>, sin BIOS</dd>
            </div>
            <div>
              <dt>Núcleo Wasm</dt>
              <dd><code>v86.wasm</code> ({fmtBytes(SILLYOS_META.v86Wasm.rawBytes)}, gz {fmtBytes(SILLYOS_META.v86Wasm.gzBytes)}) · sha256 <code>{SILLYOS_META.v86Wasm.sha256.slice(0, 12)}…</code></dd>
            </div>
            <div>
              <dt>Kernel</dt>
              <dd><code>sillyos.elf</code> ({fmtBytes(SILLYOS_META.kernelElf.rawBytes)}) · envoltorio ELF32 Multiboot1 de <code>sillyos64.elf</code> (ELF64 x86-64, <code>.text</code> idéntico de 271.216 B) · repo <code>{SILLYBOT_COMMIT.slice(0, 7)}</code></dd>
            </div>
            <div>
              <dt>Initrd (USTAR)</dt>
              <dd><code>initrd.tar</code> ({fmtBytes(SILLYOS_META.initrdTar.rawBytes)}) · 15 archivos: <code>bin/sillysh</code> (96 KiB), <code>bin/sillyc</code> (1,03 MiB), <code>examples/hello.silly</code>, <code>stage5/compiler/*.silly</code></dd>
            </div>
          </dl>
        </div>
        <div className="sillyos-meta-card">
          <h3>Límites conocidos</h3>
          <ul>
            <li><strong>RAMfs volátil:</strong> los cambios creados con <code>write</code> o <code>compile</code> se pierden al reiniciar o detener la VM.</li>
            <li><strong>Memoria mínima fija:</strong> <code>sillyos.silly</code> fija <code>USER_MMAP_START = 0x20000000</code> (512 MiB). Autocompilar <code>/stage5/compiler_s5.silly</code> requiere &gt;1,3 GiB (el test QEMU usa <code>-m 2G</code>) y no cabe en 640–1024 MiB.</li>
            <li><strong>CPU en espera activa:</strong> <code>consoleWaitRx</code> sondea el puerto <code>0x3FD</code> sin <code>hlt</code>; la VM consume un núcleo del Worker mientras está encendida.</li>
            <li><strong>Eco local:</strong> el kernel no hace eco en COM1. El texto verde apagado es eco local opcional del cliente; el texto claro es salida real del guest.</li>
            <li><strong>Sin aislamiento ni periféricos:</strong> Ring-0 único, sin <code>virtio-blk</code>, sin red, sin multitarea preventiva ni interrupciones de temporizador (propio de SillyOS v0.5).</li>
          </ul>
        </div>
      </div>
    </section>
  );
}
