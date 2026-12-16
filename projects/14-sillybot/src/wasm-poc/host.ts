// Minimal browser host for modules emitted by `sillyc-stage5 --target wasm32`.
// Zero dependency on Unicorn or any Silly interpreter: only provides the single
// ABI import `env.write(fd, ptr, len) -> i32` and invokes exported `_start()`.

export interface WasmRunResult {
  valid: boolean;
  ok: boolean;
  stdout: string;
  stderr: string;
  stdoutBytes: number;
  stderrBytes: number;
  imports: WebAssembly.ModuleImportDescriptor[];
  exports: WebAssembly.ModuleExportDescriptor[];
  memoryPages: number;
  elapsedMs: number;
  error: string | null;
}

const EBADF = -9;
const EFAULT = -14;
const decoder = new TextDecoder("utf-8", { fatal: false });

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

export function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const buf = new ArrayBuffer(bin.length);
  const out = new Uint8Array(buf);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function formatHexDump(bytes: Uint8Array): string {
  const lines: string[] = [];
  for (let i = 0; i < bytes.length; i += 16) {
    const slice = bytes.subarray(i, Math.min(i + 16, bytes.length));
    const hex = Array.from(slice, (b) => b.toString(16).padStart(2, "0")).join(" ").padEnd(47, " ");
    const ascii = Array.from(slice, (b) => (b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : ".")).join("");
    lines.push(`${i.toString(16).padStart(4, "0")}  ${hex}  |${ascii}|`);
  }
  return lines.join("\n");
}

export async function runWasmBytes(bytes: Uint8Array<ArrayBuffer>): Promise<WasmRunResult> {
  const t0 = performance.now();
  const valid = WebAssembly.validate(bytes);
  if (!valid) {
    return {
      valid: false,
      ok: false,
      stdout: "",
      stderr: "",
      stdoutBytes: 0,
      stderrBytes: 0,
      imports: [],
      exports: [],
      memoryPages: 0,
      elapsedMs: performance.now() - t0,
      error: "WebAssembly.validate() devolvió false: el binario no es un módulo Wasm válido.",
    };
  }

  let memory: WebAssembly.Memory | null = null;
  const outChunks: Uint8Array[] = [];
  const errChunks: Uint8Array[] = [];

  try {
    const { instance, module } = await WebAssembly.instantiate(bytes, {
      env: {
        write(fd: number, ptr: number, len: number): number {
          if (!memory) return EFAULT;
          if (len < 0 || ptr < 0 || ptr + len > memory.buffer.byteLength) return EFAULT;
          const copy = new Uint8Array(memory.buffer, ptr, len).slice();
          if (fd === 1) outChunks.push(copy);
          else if (fd === 2) errChunks.push(copy);
          else return EBADF;
          return len;
        },
      },
    });

    const imports = WebAssembly.Module.imports(module);
    const exports = WebAssembly.Module.exports(module);
    const mem = instance.exports.memory;
    const start = instance.exports._start;
    if (!(mem instanceof WebAssembly.Memory)) {
      throw new Error("El módulo no exporta `memory` (WebAssembly.Memory).");
    }
    if (typeof start !== "function") {
      throw new Error("El módulo no exporta `_start` (función).");
    }
    memory = mem;
    (start as () => void)();

    const out = concatBytes(outChunks);
    const err = concatBytes(errChunks);
    return {
      valid: true,
      ok: true,
      stdout: decoder.decode(out),
      stderr: decoder.decode(err),
      stdoutBytes: out.length,
      stderrBytes: err.length,
      imports,
      exports,
      memoryPages: memory.buffer.byteLength / 65536,
      elapsedMs: performance.now() - t0,
      error: null,
    };
  } catch (err) {
    const out = concatBytes(outChunks);
    const errBuf = concatBytes(errChunks);
    return {
      valid: true,
      ok: false,
      stdout: decoder.decode(out),
      stderr: decoder.decode(errBuf),
      stdoutBytes: out.length,
      stderrBytes: errBuf.length,
      imports: [],
      exports: [],
      memoryPages: memory ? memory.buffer.byteLength / 65536 : 0,
      elapsedMs: performance.now() - t0,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
