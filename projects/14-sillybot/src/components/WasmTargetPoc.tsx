import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { PATCHED_COMPILER_SHA256, UPSTREAM_COMMIT, wasmFixtures } from "../wasm-poc/fixtures";
import { base64ToBytes, formatHexDump, runWasmBytes, type WasmRunResult } from "../wasm-poc/host";
import Icon from "./Icon";

interface CustomModule {
  name: string;
  bytes: Uint8Array<ArrayBuffer>;
}

const MISSING_FOR_SILLYC_WASM = [
  "Codegen Wasm completo de sentencias y expresiones (creates, listens, screams, shouts polimórfico, does if/while, number, box, llamadas activas/pasivas, says, forgets, mourns, compacts, argv).",
  "Modelo de slots y frames de métodos en memoria lineal (sustituir r14/r15/r12/rsp y el guardado/restauración de locales).",
  "Dispatchers dinámicos (__dispatch__<método> y campos) y protocolo pasivo en funciones Wasm (call / br_table / call_indirect en lugar de saltos rel32).",
  "Runtime y GC propios en Wasm (reemplazo de rt_stage5.s) con shadow stack / raíces explícitas: Wasm no permite escanear la pila nativa de forma conservadora y memory.grow no libera memoria.",
  "Aritmética extendida sin Number de JS: i64, int128 (par de i64), f32/f64 y decimal propio de 39 dígitos (3 limbs base 10¹³).",
  "ABI de host (o WASI preview1) para read, openat, close, lseek, fstat, unlinkat, args_get y proc_exit, necesaria para File e imports.",
  "Separación formal del backend para que el compilador pueda compilarse a sí mismo con --target wasm32 y alcanzar punto fijo.",
];

export default function WasmTargetPoc() {
  const [selectedId, setSelectedId] = useState<string>(wasmFixtures[0].id);
  const [custom, setCustom] = useState<CustomModule | null>(null);
  const [result, setResult] = useState<WasmRunResult | null>(null);
  const [running, setRunning] = useState(false);
  const [showHex, setShowHex] = useState(true);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fixture = useMemo(
    () => (selectedId === "custom" ? null : wasmFixtures.find((f) => f.id === selectedId) ?? wasmFixtures[0]),
    [selectedId],
  );

  const activeBytes = useMemo<Uint8Array<ArrayBuffer> | null>(() => {
    if (selectedId === "custom") return custom?.bytes ?? null;
    return fixture ? base64ToBytes(fixture.wasmBase64) : null;
  }, [selectedId, custom, fixture]);

  const hexDump = useMemo(() => (activeBytes ? formatHexDump(activeBytes) : ""), [activeBytes]);

  const handleSelect = (id: string) => {
    setSelectedId(id);
    setResult(null);
  };

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    const copy = new Uint8Array(new ArrayBuffer(buf.byteLength));
    copy.set(new Uint8Array(buf));
    setCustom({ name: file.name, bytes: copy });
    setSelectedId("custom");
    setResult(null);
    e.target.value = "";
  };

  const handleRun = async () => {
    if (!activeBytes || running) return;
    setRunning(true);
    try {
      const res = await runWasmBytes(activeBytes);
      setResult(res);
    } finally {
      setRunning(false);
    }
  };

  const handleDownload = () => {
    if (!activeBytes) return;
    const name = fixture ? fixture.wasmFile : custom?.name || "modulo.wasm";
    const url = URL.createObjectURL(new Blob([activeBytes], { type: "application/wasm" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <section id="wasm-poc" className="section-shell wasm-section" aria-label="Prueba de concepto del target wasm32">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Avance experimental · Wasm is coming</p>
          <h2>Prueba de concepto: target <code>wasm32</code></h2>
          <p>
            Parche mínimo sobre las fuentes de <code>sillyc-stage5</code> (<strong>no</strong> es una nueva versión del
            compilador) que añade <code>--target wasm32</code> y emite módulos WebAssembly MVP reales desde el AST y el
            pool de cadenas del frontend. Este harness los valida e instancia directamente con{" "}
            <code>WebAssembly.validate</code> y <code>WebAssembly.instantiate</code>, <strong>sin Unicorn</strong>.
          </p>
        </div>
        <span className="wasm-badge"><span /> --target wasm32 · sin Unicorn</span>
      </div>

      <div className="wasm-distinction" aria-label="Distinción entre sillyc.wasm y target wasm32">
        <div className="wasm-dist-card pending">
          <div className="wasm-dist-head">
            <span className="wasm-dist-tag">A · Pendiente</span>
            <strong><code>sillyc.wasm</code> (compilador en Wasm)</strong>
          </div>
          <p>
            El propio compilador ejecutándose como WebAssembly nativo en el navegador. <strong>No está hecho.</strong>{" "}
            Por eso los módulos de abajo se compilaron previamente con el binario nativo parcheado; no se compila texto
            arbitrario aquí ni se usa Unicorn como fallback oculto.
          </p>
        </div>
        <div className="wasm-dist-card active">
          <div className="wasm-dist-head">
            <span className="wasm-dist-tag">B · Esta prueba</span>
            <strong>Target <code>wasm32</code> (programas → <code>.wasm</code>)</strong>
          </div>
          <p>
            Emisor real en <code>stage5/compiler/11_wasm_backend.silly</code> (escrito en Silly Bot). Subconjunto
            acotado a <code>Silly bot shouts &quot;&lt;literal&gt;&quot;</code>; el resto de construcciones se rechazan
            con diagnóstico de compilación. El target <code>x86_64</code> sigue siendo el predeterminado.
          </p>
        </div>
      </div>

      <div className="wasm-frame">
        <div className="wasm-toolbar">
          <div className="wasm-fixture-tabs" role="tablist" aria-label="Módulos Wasm de prueba">
            {wasmFixtures.map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={selectedId === f.id}
                className={selectedId === f.id ? "active" : ""}
                onClick={() => handleSelect(f.id)}
              >
                <code>{f.wasmFile}</code>
                <small>{f.size} B</small>
              </button>
            ))}
            {custom && (
              <button
                type="button"
                role="tab"
                aria-selected={selectedId === "custom"}
                className={selectedId === "custom" ? "active" : ""}
                onClick={() => handleSelect("custom")}
              >
                <code>{custom.name}</code>
                <small>{custom.bytes.length} B</small>
              </button>
            )}
          </div>
          <div className="wasm-toolbar-actions">
            <input
              ref={fileInputRef}
              type="file"
              accept=".wasm,application/wasm"
              onChange={handleUpload}
              className="wasm-file-input"
              aria-label="Cargar módulo .wasm local"
            />
            <button type="button" onClick={() => fileInputRef.current?.click()} title="Cargar un .wasm compilado localmente con --target wasm32">
              <Icon name="file" size={14} />
              <span>Cargar .wasm</span>
            </button>
            <button type="button" onClick={handleDownload} disabled={!activeBytes} title="Descargar el binario .wasm seleccionado">
              <Icon name="download" size={14} />
              <span>Descargar</span>
            </button>
          </div>
        </div>

        <div className="wasm-panes">
          <div className="wasm-left">
            <div className="pane-title">
              <span><Icon name="code" size={14} /> {fixture ? fixture.sourceFile : custom?.name ?? "módulo"}</span>
              <span>{fixture ? `compilado AOT · ${fixture.size} B` : custom ? `archivo local · ${custom.bytes.length} B` : ""}</span>
            </div>
            {fixture ? (
              <div className="wasm-source-box">
                <pre className="wasm-source-pre">{fixture.source}</pre>
                <div className="wasm-cmd">
                  <span>Comando</span>
                  <code>{fixture.command}</code>
                </div>
                <div className="wasm-hash">
                  <span>SHA-256 (.wasm)</span>
                  <code className="wasm-sha">{fixture.sha256}</code>
                </div>
              </div>
            ) : (
              <div className="wasm-source-box">
                <p className="wasm-custom-note">
                  Módulo <code>{custom?.name}</code> cargado desde archivo local ({custom?.bytes.length ?? 0} bytes).
                  El host espera la ABI <code>env.write(fd, ptr, len) -&gt; i32</code> y exports <code>memory</code> y{" "}
                  <code>_start</code>.
                </p>
              </div>
            )}

            <div className="wasm-hex-head">
              <span>Binario WebAssembly real ({activeBytes?.length ?? 0} B)</span>
              <button type="button" onClick={() => setShowHex((v) => !v)}>
                {showHex ? "Ocultar hex" : "Mostrar hex"}
              </button>
            </div>
            {showHex && activeBytes && (
              <pre className="wasm-hex-pre" tabIndex={0} aria-label="Volcado hexadecimal del módulo WebAssembly">{hexDump}</pre>
            )}
          </div>

          <div className="wasm-right">
            <div className="pane-title">
              <span><Icon name="terminal" size={14} /> <span>Host WebAssembly (sólo <code>env.write</code>)</span></span>
              <span>{result ? `${result.elapsedMs.toFixed(2)} ms` : "sin ejecutar"}</span>
            </div>
            <div className="wasm-output" aria-live="polite">
              {!result ? (
                <div className="wasm-empty">
                  <Icon name="cpu" size={28} />
                  <p>Pulse «Validar e instanciar» para ejecutar el módulo.</p>
                  <span>El host sólo implementa <code>env.write(fd, ptr, len)</code>; no interpreta Silly ni carga Unicorn.</span>
                </div>
              ) : (
                <>
                  <dl className="wasm-abi-grid">
                    <div>
                      <dt>WebAssembly.validate</dt>
                      <dd className={result.valid ? "ok" : "bad"}>{result.valid ? "true" : "false"}</dd>
                    </div>
                    <div>
                      <dt>Memoria lineal</dt>
                      <dd>{result.memoryPages} {result.memoryPages === 1 ? "página" : "páginas"} ({result.memoryPages * 64} KiB)</dd>
                    </div>
                    <div>
                      <dt>Imports</dt>
                      <dd className="wasm-imports">
                        {result.imports.length === 0
                          ? "—"
                          : result.imports.map((i) => `${i.module}.${i.name} (${i.kind})`).join(", ")}
                      </dd>
                    </div>
                    <div>
                      <dt>Exports</dt>
                      <dd className="wasm-exports">
                        {result.exports.length === 0
                          ? "—"
                          : result.exports.map((e) => `${e.name} (${e.kind})`).join(", ")}
                      </dd>
                    </div>
                  </dl>

                  <div className="stream-block">
                    <span className="stream-label">stdout (fd 1 · {result.stdoutBytes} B)</span>
                    {result.stdout.length > 0 ? (
                      <pre className="wasm-stdout">{result.stdout}</pre>
                    ) : (
                      <p className="stream-empty">(vacío)</p>
                    )}
                  </div>

                  {result.stderr.length > 0 && (
                    <div className="stream-block stream-stderr">
                      <span className="stream-label">stderr (fd 2 · {result.stderrBytes} B)</span>
                      <pre className="stderr">{result.stderr}</pre>
                    </div>
                  )}

                  {result.error && (
                    <div className="diagnostic wasm-error">
                      <Icon name="alert" size={17} />
                      <span>{result.error}</span>
                    </div>
                  )}

                  {result.ok && (
                    <p className="success-line wasm-ok">
                      <Icon name="check" size={15} /> _start() completado · ejecución nativa WebAssembly
                    </p>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        <div className="wasm-status">
          <div className="wasm-status-meta">
            <span>ABI: <code>env.write(i32,i32,i32)-&gt;i32</code> · exports <code>memory</code>, <code>_start</code></span>
            <span className="status-divider">/</span>
            <span>base <code>{UPSTREAM_COMMIT.slice(0, 7)}</code> · binario parcheado <code>{PATCHED_COMPILER_SHA256.slice(0, 10)}…</code> (gen2 = gen3)</span>
          </div>
          <button type="button" className="run-button wasm-run-btn" onClick={handleRun} disabled={!activeBytes || running}>
            <Icon name="play" size={15} />
            {running ? "Instanciando…" : "Validar e instanciar"}
          </button>
        </div>
      </div>

      <details className="wasm-roadmap">
        <summary>
          <Icon name="list" size={15} />
          <span>Qué falta para convertir el propio compilador en <code>sillyc.wasm</code> ({MISSING_FOR_SILLYC_WASM.length} bloques)</span>
        </summary>
        <ol>
          {MISSING_FOR_SILLYC_WASM.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
        <p className="wasm-roadmap-note">
          Fuentes del parche en <code>wasm-target/sillyc-wasm32-target.patch</code> y{" "}
          <code>wasm-target/11_wasm_backend.silly</code>. Harness CLI: <code>node scripts/test-wasm-target.mjs</code>.
        </p>
      </details>
    </section>
  );
}
