import { useCallback, useEffect, useRef, useState } from "react";
import RuntimeWorker from "../runtime/worker?worker&inline";
import type { RunResult } from "../runtime/engine";
import type { WorkerRequest, WorkerResponse } from "../runtime/worker";
import { VfsStore, type VfsFileSnapshot } from "../runtime/vfs";
import { parseArgv } from "../runtime/argv";
import { examples } from "../data/examples";
import CodeEditor from "./CodeEditor";
import VfsPanel, { type VfsChangeKind } from "./VfsPanel";
import Icon from "./Icon";

const utf8Encoder = new TextEncoder();

function saved(): { code: string; input: string; example: string } {
  try {
    const s = JSON.parse(localStorage.getItem("silly-playground") || "null");
    if (s && typeof s.code === "string") {
      return { code: s.code, input: s.input || "", example: s.example || "custom" };
    }
  } catch { /* storage unavailable */ }
  return { code: examples[0].code, input: "", example: examples[0].id };
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function diffVfs(before: VfsFileSnapshot[], after: VfsFileSnapshot[]): Record<string, VfsChangeKind> {
  const prev = new Map(before.map((f) => [f.path, f.data]));
  const out: Record<string, VfsChangeKind> = {};
  for (const f of after) {
    const old = prev.get(f.path);
    if (!old) out[f.path] = "nuevo";
    else if (!bytesEqual(old, f.data)) out[f.path] = "modificado";
  }
  return out;
}

function formatElapsed(ms: number): string {
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`;
}

type CapStatus = "verificado" | "no probado" | "no soportado";
const capabilities: { name: string; status: CapStatus; detail: string }[] = [
  { name: "Compilación Stage 5 → ELF64", status: "verificado", detail: "sillyc-stage5 (gen3, sin modificar) ejecutado en Unicorn Wasm; los ejemplos sin archivos usan ELF precompilado con el mismo binario." },
  { name: "Imports desde VFS (declares … from)", status: "verificado", detail: "Compilación en vivo obligatoria. Rutas relativas/absolutas bajo /workspace, . y .. sin escape, deduplicación por st_dev/st_ino." },
  { name: "File: abrir, crear, leer, escribir, seek, cerrar", status: "verificado", detail: "openat (257, AT_FDCWD=-100 con signo), read (0), write (1), lseek (8: SET/CUR/END), fstat (5, struct stat 144 B Linux x86-64) y close (3). FDs cerrados al terminar cada emulación." },
  { name: "stdio separado (fd 0/1/2)", status: "verificado", detail: "stdin prellenado; stdout y stderr se capturan y muestran por separado." },
  { name: "Argumentos iniciales (argv)", status: "verificado", detail: "Stack System V AMD64 (argc, argv, NULL, envp NULL, AT_NULL) conservando argv[0] = /workspace/programa; soporta argumentos con espacios entre comillas." },
  { name: "Snapshot del compilador en Worker", status: "verificado", detail: "Se reutiliza entre ejecuciones (~32 s primera, ~16 s siguientes). Cancelar una ejecución termina el Worker e invalida el snapshot." },
  { name: "mmap (9) y brk (12)", status: "verificado", detail: "Asignador por avance con páginas rellenas a cero (MAP_ANONYMOUS); tope de 128 MiB por petición." },
  { name: "int128, reales, compacts, PackedInts, Memory, forgets/mourns", status: "no probado", detail: "Presentes en el binario sillyc-stage5, pero fuera de la batería automatizada del host en este corte." },
  { name: "munmap (11)", status: "no soportado", detail: "No-op en el host (devuelve 0 para no abortar el GC de Stage 5). No libera memoria en WebAssembly ni mitiga la fragmentación/pinning del GC; las regiones sólo se descartan al cerrar la instancia de Unicorn." },
  { name: "File: truncates, removes, mkdir, makeExecutable, lists", status: "no soportado", detail: "ftruncate (77), unlinkat (263), mkdirat (258), fchmod (91) y getdents64 (217) se registran y devuelven -38 (ENOSYS)." },
  { name: "FileSync (fsync 74) y FileLock (flock 73)", status: "no soportado", detail: "Sin durabilidad ni bloqueos reales; se registran y devuelven -38 (ENOSYS)." },
  { name: "Procesos, pipes y espera (cuppa / bossy)", status: "no soportado", detail: "fork (57), execve (59), wait4 (61), pipe2 (293), dup2 (33) y nanosleep (35) devuelven -38 (ENOSYS)." },
  { name: "open (2), stat (4), getcwd (79), newfstatat (262)", status: "no soportado", detail: "No invocadas en la traza real de sillyc-stage5 ni de su runtime; si se llaman, devuelven -38 (ENOSYS)." },
  { name: "Symlinks, hardlinks, permisos POSIX, TTY, red, persistencia tras recarga", status: "no soportado", detail: "Fuera de alcance. El VFS vive sólo en memoria de la sesión y se resetea al recargar la página." },
];

export default function Playground() {
  const [initial] = useState(saved);
  const [code, setCode] = useState(initial.code);
  const [input, setInput] = useState(initial.input);
  const [example, setExample] = useState(initial.example);
  const [tab, setTab] = useState<"output" | "input" | "syscalls">("output");
  const [result, setResult] = useState<RunResult | null>(null);
  const [running, setRunning] = useState(false);
  const [copied, setCopied] = useState(false);
  const [phase, setPhase] = useState("");
  const [argsText, setArgsText] = useState("");
  const [vfsFiles, setVfsFiles] = useState<VfsFileSnapshot[]>([]);
  const [selectedVfs, setSelectedVfs] = useState<string | null>(null);
  const [vfsChanges, setVfsChanges] = useState<Record<string, VfsChangeKind>>({});

  const worker = useRef<Worker | null>(null);
  const activeRunId = useRef(0);
  const runningRef = useRef(false);
  const vfsBeforeRun = useRef<VfsFileSnapshot[]>([]);
  const vfsRef = useRef<VfsFileSnapshot[]>(vfsFiles);
  vfsRef.current = vfsFiles;

  useEffect(() => {
    try { localStorage.setItem("silly-playground", JSON.stringify({ code, input, example })); } catch { /* storage unavailable */ }
  }, [code, input, example]);

  const terminateWorker = useCallback(() => {
    activeRunId.current += 1; // discard any in-flight/late messages
    if (worker.current) {
      worker.current.terminate(); // also invalidates compiler snapshot
      worker.current = null;
    }
    runningRef.current = false;
    setRunning(false);
    setPhase("");
  }, []);

  const ensureWorker = useCallback(() => {
    if (worker.current) return worker.current;
    const w = new RuntimeWorker();
    w.onmessage = (e: MessageEvent<WorkerResponse>) => {
      const msg = e.data;
      if (msg.runId !== activeRunId.current) return; // ignore stale result
      if (msg.type === "phase") {
        setPhase(msg.text);
        return;
      }
      const res = msg.result;
      const changes = diffVfs(vfsBeforeRun.current, res.files);
      setVfsFiles(res.files);
      setVfsChanges(changes);
      const firstNew = Object.keys(changes).find((k) => changes[k] === "nuevo");
      if (firstNew) setSelectedVfs((prev) => prev ?? firstNew);
      setResult(res);
      runningRef.current = false;
      setRunning(false);
      setPhase("");
    };
    w.onerror = (e) => {
      const failedId = activeRunId.current;
      worker.current?.terminate();
      worker.current = null; // invalidate snapshot after worker error
      if (failedId !== activeRunId.current) return;
      runningRef.current = false;
      setRunning(false);
      setPhase("");
      setResult({
        ok: false,
        stdout: "",
        stderr: "",
        error: e.message || "No se pudo iniciar el emulador",
        line: null,
        elfSize: 0,
        exitCode: null,
        compileExitCode: null,
        elapsed: 0,
        source: "en vivo",
        snapshotReused: false,
        unsupportedSyscalls: [],
        files: vfsRef.current,
      });
    };
    worker.current = w;
    return w;
  }, []);

  useEffect(() => {
    const load = (e: Event) => {
      const data = (e as CustomEvent<{ code: string; title?: string }>).detail;
      if (runningRef.current) terminateWorker();
      setCode(data.code);
      setExample("custom");
      setResult(null);
      setTab("output");
      document.getElementById("playground")?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    window.addEventListener("silly:load", load);
    return () => {
      window.removeEventListener("silly:load", load);
      worker.current?.terminate();
      worker.current = null;
    };
  }, [terminateWorker]);

  const run = useCallback(() => {
    if (runningRef.current) return;
    const runId = activeRunId.current + 1;
    activeRunId.current = runId;
    runningRef.current = true;
    vfsBeforeRun.current = vfsRef.current;
    setRunning(true);
    setTab("output");
    setResult(null);
    setVfsChanges({});
    setPhase("Preparando ejecución…");
    const w = ensureWorker();
    const argv = ["/workspace/programa", ...parseArgv(argsText)];
    const req: WorkerRequest = { type: "run", runId, source: code, input, files: vfsRef.current, argv };
    w.postMessage(req);
  }, [code, input, argsText, ensureWorker]);

  const seedExampleFiles = (exFiles?: { path: string; content: string }[]) => {
    if (!exFiles || exFiles.length === 0) return;
    const store = new VfsStore(vfsRef.current);
    for (const f of exFiles) store.putFile(f.path, utf8Encoder.encode(f.content));
    const snap = store.snapshot();
    setVfsFiles(snap);
    setSelectedVfs(exFiles[0].path);
    setVfsChanges({});
  };

  const select = (id: string) => {
    const ex = examples.find((e) => e.id === id);
    if (!ex) return;
    if (runningRef.current) terminateWorker();
    setExample(id);
    setCode(ex.code);
    setInput(ex.input || "");
    setArgsText("");
    setResult(null);
    setTab("output");
    seedExampleFiles(ex.files);
  };

  const reset = () => {
    if (runningRef.current) terminateWorker();
    const ex = examples.find((e) => e.id === example) || examples[0];
    setCode(ex.code);
    setInput(ex.input || "");
    setArgsText("");
    setResult(null);
    setExample(ex.id);
    seedExampleFiles(ex.files);
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    catch {
      const el = document.createElement("textarea");
      el.value = code;
      document.body.append(el);
      el.select();
      document.execCommand("copy");
      el.remove();
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([code], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${example === "custom" ? "programa" : example}.silly`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const stop = () => {
    terminateWorker();
    setResult({
      ok: false,
      stdout: "",
      stderr: "",
      error: "Ejecución detenida por el usuario (Worker reiniciado; snapshot del compilador invalidado).",
      line: null,
      elfSize: 0,
      exitCode: null,
      compileExitCode: null,
      elapsed: 0,
      source: "en vivo",
      snapshotReused: false,
      unsupportedSyscalls: [],
      files: vfsRef.current,
    });
  };

  const unsupportedCount = result?.unsupportedSyscalls.reduce((n, r) => n + r.count, 0) ?? 0;

  return (
    <section id="playground" className="section-shell playground-section">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Sección IV · Laboratorio</p>
          <h2>Pruébalo tú mismo</h2>
          <p>
            Compilador real <code>sillyc-stage5</code> (ELF64 x86-64) y binarios generados ejecutados en Unicorn
            (WebAssembly) con un sistema de archivos virtual en <code>/workspace</code>. Sin intérprete ni backend.
          </p>
        </div>
        <span className="runtime-badge"><span /> sillyc-stage5 → ELF64 → Unicorn</span>
      </div>

      <div className="playground-frame">
        <div className="playground-toolbar">
          <label className="example-select">
            <span>Ejemplo</span>
            <select value={example} onChange={(e) => select(e.target.value)} aria-label="Seleccionar ejemplo">
              <option value="custom" disabled>Programa personalizado</option>
              {examples.map((e) => (
                <option key={e.id} value={e.id}>{e.title} · Stage {e.stage}</option>
              ))}
            </select>
          </label>
          <div className="editor-actions">
            <button type="button" onClick={reset} title="Restablecer ejemplo"><Icon name="reset" /><span>Restablecer</span></button>
            <button type="button" onClick={copy} title="Copiar código"><Icon name={copied ? "check" : "copy"} /><span>{copied ? "Copiado" : "Copiar"}</span></button>
            <button type="button" onClick={download} title="Descargar .silly"><Icon name="download" /><span>Descargar</span></button>
          </div>
        </div>

        <div className="playground-panes">
          <div className="source-pane">
            <div className="pane-title">
              <span><Icon name="code" size={15} /> programa.silly</span>
              <span>UTF-8 · {code.split("\n").length} líneas</span>
            </div>
            <CodeEditor
              value={code}
              onChange={(v) => { setCode(v); setExample("custom"); }}
              onRun={run}
              errorLine={result?.line}
            />
          </div>

          <div className="output-pane">
            <div className="output-tabs">
              <button type="button" className={tab === "output" ? "active" : ""} onClick={() => setTab("output")}>
                <Icon name="terminal" size={15} />Salida
              </button>
              <button type="button" className={tab === "input" ? "active" : ""} onClick={() => setTab("input")}>
                Entrada (stdin)
              </button>
              <button type="button" className={tab === "syscalls" ? "active" : ""} onClick={() => setTab("syscalls")}>
                Syscalls{unsupportedCount > 0 && <span className="tab-badge">{unsupportedCount}</span>}
              </button>
            </div>

            {tab === "input" ? (
              <div className="input-pane">
                <label className="argv-bar">
                  <span>argv</span>
                  <input
                    type="text"
                    value={argsText}
                    onChange={(e) => setArgsText(e.target.value)}
                    placeholder={'alpha "hello world"  (argv[0] = /workspace/programa)'}
                    aria-label="Argumentos de línea de comandos"
                    disabled={running}
                  />
                </label>
                <textarea
                  className="stdin-input"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Texto de entrada (stdin, fd 0) para Silly bot listens to…"
                  aria-label="Entrada estándar"
                />
              </div>
            ) : tab === "syscalls" ? (
              <div className="output-content syscalls-pane">
                <p className="syscalls-intro">
                  Syscalls no soportadas invocadas durante la última ejecución. El host las registra sin detener la
                  emulación y devuelve <code>-38 (ENOSYS)</code>.
                </p>
                {!result || result.unsupportedSyscalls.length === 0 ? (
                  <p className="stream-empty">Ninguna syscall no soportada registrada.</p>
                ) : (
                  <div className="syscalls-table-wrap">
                    <table className="syscalls-table">
                      <thead>
                        <tr><th>#</th><th>Nombre</th><th>Fase</th><th>Llamadas</th><th>Retorno</th></tr>
                      </thead>
                      <tbody>
                        {result.unsupportedSyscalls.map((u) => (
                          <tr key={`${u.phase}-${u.nr}`}>
                            <td>{u.nr}</td>
                            <td>{u.name ?? "desconocida"}</td>
                            <td>{u.phase}</td>
                            <td>{u.count}</td>
                            <td>-38 (ENOSYS)</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : (
              <div className="output-content" aria-live="polite">
                {running ? (
                  <p className="output-hint"><span className="spinner" /> {phase || "Ejecutando…"}</p>
                ) : result ? (
                  <>
                    <div className="stream-block">
                      <span className="stream-label">stdout (fd 1)</span>
                      {result.stdout.length > 0 ? (
                        <pre className="stdout">{result.stdout}</pre>
                      ) : (
                        <p className="stream-empty">(vacío)</p>
                      )}
                    </div>
                    {result.stderr.length > 0 && (
                      <div className="stream-block stream-stderr">
                        <span className="stream-label">stderr (fd 2)</span>
                        <pre className="stderr">{result.stderr}</pre>
                      </div>
                    )}
                    {result.error && (
                      <div className="diagnostic">
                        <Icon name="alert" size={18} />
                        <span>{result.error}</span>
                      </div>
                    )}
                    {unsupportedCount > 0 && (
                      <button type="button" className="syscall-warn-btn" onClick={() => setTab("syscalls")}>
                        <Icon name="info" size={15} />
                        {result.unsupportedSyscalls.length} syscall{result.unsupportedSyscalls.length === 1 ? "" : "s"} no soportada{result.unsupportedSyscalls.length === 1 ? "" : "s"} ({unsupportedCount} llamada{unsupportedCount === 1 ? "" : "s"}, -38 ENOSYS) — ver traza
                      </button>
                    )}
                    {result.ok && (
                      <p className="success-line"><Icon name="check" size={15} /> Proceso terminado · exit 0</p>
                    )}
                  </>
                ) : (
                  <div className="output-empty">
                    <Icon name="terminal" size={30} />
                    <p>La salida aparecerá aquí.</p>
                    <span>Pulse Ejecutar o Ctrl / ⌘ + Enter.</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <VfsPanel
          files={vfsFiles}
          selectedPath={selectedVfs}
          changes={vfsChanges}
          disabled={running}
          onSelect={setSelectedVfs}
          onChange={(next) => { setVfsFiles(next); setVfsChanges({}); }}
        />

        <div className="playground-status">
          <div>
            <span className={running ? "status-dot running" : result && !result.ok ? "status-dot error" : "status-dot"} />
            <span>{running ? (phase || "Ejecutando") : result ? (result.ok ? "OK" : "Error") : "Listo"}</span>
            {result && !running && (
              <>
                <span className="status-divider">/</span>
                <span>exit {result.exitCode ?? "—"}</span>
                <span className="status-divider">/</span>
                <span>ELF {result.elfSize} B</span>
                <span className="status-divider">/</span>
                <span>{result.source}{result.snapshotReused ? " (snapshot)" : ""}</span>
                <span className="status-divider">/</span>
                <span>{formatElapsed(result.elapsed)}</span>
              </>
            )}
            {!result && !running && (
              <>
                <span className="status-divider">/</span>
                <span>100% cliente · VFS /workspace</span>
              </>
            )}
          </div>
          <button type="button" className={running ? "run-button stop" : "run-button"} onClick={running ? stop : run}>
            <Icon name={running ? "stop" : "play"} size={16} />
            {running ? "Detener" : "Ejecutar"}
            <kbd>⌘ ↵</kbd>
          </button>
        </div>
      </div>

      <div className="capability-matrix" aria-label="Matriz de capacidades del playground">
        <div className="capability-header">
          <h3>Matriz de capacidades del host</h3>
          <p>
            El compilador emite el prefijo <code>sillyc-stage3:</code> en sus diagnósticos (comportamiento original del
            binario <code>sillyc-stage5</code>, sin modificar). Límite de ejecución de programas: 200 M instrucciones.
          </p>
        </div>
        <div className="capability-table-wrap" tabIndex={0} role="region" aria-label="Tabla de capacidades del host">
          <table className="capability-table">
            <thead>
              <tr><th>Capacidad</th><th>Estado</th><th>Detalle / motivo</th></tr>
            </thead>
            <tbody>
              {capabilities.map((c) => (
                <tr key={c.name}>
                  <td className="cap-name">{c.name}</td>
                  <td><span className={`cap-pill ${c.status.replace(" ", "-")}`}>{c.status}</span></td>
                  <td className="cap-detail">{c.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
