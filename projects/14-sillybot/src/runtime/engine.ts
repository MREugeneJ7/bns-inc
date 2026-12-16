// Real execution chain, no interpreter:
//   1. sillyc-stage5 (the repository's self-hosted compiler, an x86-64 ELF) runs
//      under Unicorn (QEMU TCG compiled to WebAssembly) with Linux x86-64 syscalls
//      backed by an in-memory VFS rooted at /workspace.
//      It reads the .silly source on stdin and writes an ELF64 on stdout.
//   2. The generated ELF runs under a fresh Unicorn instance with its own FD table
//      and stdin/stdout/stderr, sharing the same persistent VfsStore.
// After the compiler's one-time initialisation (before the first stdin read and
// before any VFS access), the machine state is snapshotted so subsequent live
// compilations restore that state instead of initialising again.
import MUnicorn from "@alexaltea/unicorn-js/x86";
import { compilerBase64 } from "./compiler";
import { prebuilt } from "./prebuilt";
import {
  EBADF,
  EINVAL,
  ENOSYS,
  FdTable,
  VfsStore,
  type VfsFileSnapshot,
} from "./vfs";
import {
  recordUnsupportedSyscall,
  type ExecPhase,
  type UnsupportedSyscallRecord,
} from "./syscalls";

export type Phase = (text: string) => void;

export interface RunResult {
  ok: boolean;
  stdout: string;
  stderr: string;
  error: string | null;
  line: number | null;
  elfSize: number;
  exitCode: number | null;
  compileExitCode: number | null;
  elapsed: number;
  source: "precompilado" | "en vivo";
  snapshotReused: boolean;
  unsupportedSyscalls: UnsupportedSyscallRecord[];
  files: VfsFileSnapshot[];
}

const PAGE = 0x1000;
const up = (a: number) => Math.ceil(a / PAGE) * PAGE;
const down = (a: number) => Math.floor(a / PAGE) * PAGE;
const STACK_BASE = 0x7f0000000000;
const STACK_SIZE = 8 * 1024 * 1024;
const STACK_HEADROOM = 0x1000; // room above initial RSP for argc/argv/envp/auxv
const MMAP_BASE = 0x10000000;
const MMAP_CAP = 128 * 1024 * 1024; // per mmap request, emulator-side
// Instruction budget for user programs. Unicorn's time-based timeout needs threads,
// which the browser build does not provide, so the budget is counted instead.
const PROGRAM_MAX_INSNS = 200_000_000;
const MAX_PATH_BYTES = 4095;

const asI32 = (v: bigint): number => Number(BigInt.asIntN(32, v));
const asI64 = (v: bigint): bigint => BigInt.asIntN(64, v);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let unicornModule: Promise<any> | null = null;
function loadUnicorn() {
  unicornModule ??= MUnicorn();
  return unicornModule;
}

const fromBase64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const encoder = new TextEncoder();
const decoder = new TextDecoder();

/**
 * Returns true if the source references module imports or File/FileSync/FileLock,
 * in which case it must always compile and execute live (never from prebuilt).
 */
export function usesFilesOrImports(source: string): boolean {
  for (const raw of source.split("\n")) {
    const line = raw.split("#")[0];
    if (/\bdeclares\b.+\bfrom\b/i.test(line)) return true;
    if (/\bcreates\s+(File|FileSync|FileLock)\b/.test(line)) return true;
  }
  return false;
}

interface Segment { offset: number; vaddr: number; filesz: number; memsz: number }
function parseElf(elf: Uint8Array): { entry: number; segments: Segment[] } {
  const dv = new DataView(elf.buffer, elf.byteOffset, elf.byteLength);
  if (elf.length < 64 || elf[0] !== 0x7f || elf[1] !== 0x45 || elf[2] !== 0x4c || elf[3] !== 0x46) {
    throw new Error("el resultado no es un ELF64 válido");
  }
  const entry = Number(dv.getBigUint64(24, true));
  const phoff = Number(dv.getBigUint64(32, true));
  const phentsize = dv.getUint16(54, true);
  const phnum = dv.getUint16(56, true);
  const segments: Segment[] = [];
  for (let i = 0; i < phnum; i++) {
    const o = phoff + i * phentsize;
    if (dv.getUint32(o, true) !== 1) continue; // PT_LOAD
    segments.push({
      offset: Number(dv.getBigUint64(o + 8, true)),
      vaddr: Number(dv.getBigUint64(o + 16, true)),
      filesz: Number(dv.getBigUint64(o + 32, true)),
      memsz: Number(dv.getBigUint64(o + 40, true)),
    });
  }
  return { entry, segments };
}

/**
 * Reads a NUL-terminated C string from guest memory without crossing unmapped
 * page boundaries. Uses `%` (not bitwise `&`) to preserve 47-bit stack addresses.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function readCString(e: any, addr: number): string | number {
  const bytes: number[] = [];
  let cur = addr;
  while (bytes.length <= MAX_PATH_BYTES) {
    const pageRem = PAGE - (cur % PAGE);
    const chunkLen = Math.min(pageRem, 64, MAX_PATH_BYTES + 1 - bytes.length);
    const chunk = e.mem_read(cur, chunkLen) as Uint8Array;
    for (let i = 0; i < chunk.length; i++) {
      if (chunk[i] === 0) return decoder.decode(new Uint8Array(bytes));
      bytes.push(chunk[i]);
    }
    cur += chunkLen;
  }
  return EINVAL;
}

/**
 * Writes a minimal System V AMD64 initial stack at the top of the mapped stack
 * region: argc, argv pointers, NULL, envp NULL, auxv AT_NULL (0, 0).
 * Returns the 16-byte aligned initial RSP.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function setupInitialStack(e: any, argv: string[]): number {
  const stackTop = STACK_BASE + STACK_SIZE;
  if (argv.length === 0) {
    return stackTop - STACK_HEADROOM; // mapped memory is zero-initialised (argc = 0)
  }
  // Place NUL-terminated argument strings below stackTop.
  let strCursor = stackTop - 16;
  const ptrs: bigint[] = [];
  for (let i = argv.length - 1; i >= 0; i--) {
    const encoded = encoder.encode(argv[i] + "\0");
    strCursor -= encoded.length;
    e.mem_write(strCursor, encoded);
    ptrs.unshift(BigInt(strCursor));
  }
  // Table: argc (1) + argv (N) + NULL (1) + envp NULL (1) + auxv AT_NULL (2)
  const slots = 1 + ptrs.length + 1 + 1 + 2;
  const tableBytes = slots * 8;
  // Align RSP down to 16 bytes, leaving the table strictly below the strings.
  const rsp = Math.floor((strCursor - tableBytes) / 16) * 16;
  if (rsp < STACK_BASE + PAGE) throw new Error("argv excede el espacio reservado de la pila");
  const buf = new Uint8Array(tableBytes);
  const dv = new DataView(buf.buffer);
  let off = 0;
  dv.setBigUint64(off, BigInt(ptrs.length), true); off += 8;
  for (const p of ptrs) { dv.setBigUint64(off, p, true); off += 8; }
  // Remaining slots (argv NULL, envp NULL, AT_NULL key/val) are already 0.
  e.mem_write(rsp, buf);
  return rsp;
}

interface Snapshot {
  ctx: number;
  regions: { b: number; len: number; data: Uint8Array }[];
  nextMap: number;
  rip: bigint;
}

export interface ExecOptions {
  elf: Uint8Array;
  stdin: Uint8Array;
  maxInsns: number; // 0 = unlimited
  phase: ExecPhase;
  vfs: VfsStore;
  unsupported: UnsupportedSyscallRecord[];
  argv?: string[];
  snapshot?: Snapshot | null;
  takeSnapshot?: boolean;
}

export interface ExecOutput {
  stdout: Uint8Array;
  stderr: Uint8Array;
  exitCode: number | null;
  error: string | null;
  snapshot: Snapshot | null;
}

const concat = (parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};

// Reusable 1 MiB zero buffer. Unicorn.js in Emscripten reuses freed heap blocks
// across Unicorn instances without zeroing them, whereas Linux guarantees that
// MAP_ANONYMOUS, BSS and initial stack pages start zero-filled.
const ZERO_CHUNK = new Uint8Array(1 << 20);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapZeroed(e: any, addr: number, size: number, prot: number): void {
  e.mem_map(addr, size, prot);
  let off = 0;
  while (off < size) {
    const step = Math.min(ZERO_CHUNK.length, size - off);
    e.mem_write(addr + off, step === ZERO_CHUNK.length ? ZERO_CHUNK : ZERO_CHUNK.subarray(0, step));
    off += step;
  }
}

export async function executeElf(opts: ExecOptions): Promise<ExecOutput> {
  const uc = await loadUnicorn();
  const e = new uc.Unicorn(uc.ARCH_X86, uc.MODE_64);
  const fds = new FdTable(opts.vfs);
  const stdout: Uint8Array[] = [];
  const stderr: Uint8Array[] = [];
  let inp = 0;
  let nextMap = MMAP_BASE;
  let exitCode: number | null = null;
  let snapshot: Snapshot | null = null;
  let touchedVfs = false;
  const R = (reg: number) => e.reg_read_i64(reg) as bigint;
  const W = (reg: number, v: bigint) => e.reg_write_i64(reg, v);

  let error: string | null = null;
  try {
    let start: number;
    if (opts.snapshot) {
      for (const r of opts.snapshot.regions) {
        e.mem_map(r.b, r.len, uc.PROT_ALL);
        e.mem_write(r.b, r.data);
      }
      e.context_restore(opts.snapshot.ctx);
      nextMap = opts.snapshot.nextMap;
      start = Number(opts.snapshot.rip);
    } else {
      const info = parseElf(opts.elf);
      for (const s of info.segments) {
        const b = down(s.vaddr);
        mapZeroed(e, b, up(s.vaddr + s.memsz) - b, uc.PROT_ALL);
        if (s.filesz > 0) {
          e.mem_write(s.vaddr, opts.elf.subarray(s.offset, s.offset + s.filesz));
        }
      }
      mapZeroed(e, STACK_BASE, STACK_SIZE, uc.PROT_ALL);
      const rsp = setupInitialStack(e, opts.argv ?? []);
      W(uc.X86_REG_RSP, BigInt(rsp));
      start = info.entry;
    }

    e.hook_add(
      uc.HOOK_INSN,
      () => {
        const num = Number(R(uc.X86_REG_RAX));
        const a1 = R(uc.X86_REG_RDI);
        const a2 = R(uc.X86_REG_RSI);
        const a3 = R(uc.X86_REG_RDX);
        const a4 = R(uc.X86_REG_R10);

        // Snapshot compiler state right before the first stdin read, provided
        // no VFS syscall has occurred yet (everything before is input-independent).
        if (num === 0 && asI32(a1) === 0 && opts.takeSnapshot && !snapshot && !touchedVfs) {
          const ctx = e.context_alloc();
          e.context_save(ctx);
          const regions = e.mem_regions().map((r: { begin: number | bigint; end: number | bigint }) => {
            const b = Number(r.begin);
            const len = Number(r.end) - b + 1;
            return { b, len, data: (e.mem_read(b, len) as Uint8Array).slice() };
          });
          snapshot = { ctx, regions, nextMap, rip: R(uc.X86_REG_RIP) };
        }

        let ret: bigint;
        switch (num) {
          case 0: {
            // read(int fd, void *buf, size_t count)
            const fd = asI32(a1);
            const buf = Number(a2);
            const count = Number(a3);
            if (count < 0) {
              ret = BigInt(EINVAL);
            } else if (fd === 0) {
              const k = Math.min(count, opts.stdin.length - inp);
              if (k > 0) {
                e.mem_write(buf, opts.stdin.subarray(inp, inp + k));
                inp += k;
              }
              ret = BigInt(Math.max(k, 0));
            } else if (fd >= 3) {
              const res = fds.read(fd, count);
              if (typeof res === "number") {
                ret = BigInt(res);
              } else {
                if (res.length > 0) e.mem_write(buf, res);
                ret = BigInt(res.length);
              }
            } else {
              ret = BigInt(EBADF);
            }
            break;
          }
          case 1: {
            // write(int fd, const void *buf, size_t count)
            const fd = asI32(a1);
            const buf = Number(a2);
            const count = Number(a3);
            if (count < 0) {
              ret = BigInt(EINVAL);
            } else if (fd === 1 || fd === 2) {
              if (count > 0) {
                const bytes = (e.mem_read(buf, count) as Uint8Array).slice();
                (fd === 1 ? stdout : stderr).push(bytes);
              }
              ret = BigInt(count);
            } else if (fd >= 3) {
              const bytes = count > 0 ? (e.mem_read(buf, count) as Uint8Array).slice() : new Uint8Array(0);
              ret = BigInt(fds.write(fd, bytes));
            } else {
              ret = BigInt(EBADF);
            }
            break;
          }
          case 3: {
            // close(int fd)
            const fd = asI32(a1);
            ret = fd >= 3 ? BigInt(fds.close(fd)) : BigInt(EBADF);
            break;
          }
          case 5: {
            // fstat(int fd, struct stat *statbuf)
            const fd = asI32(a1);
            const statBuf = Number(a2);
            if (fd < 3) {
              ret = BigInt(EBADF);
            } else {
              const res = fds.fstat(fd);
              if (typeof res === "number") {
                ret = BigInt(res);
              } else {
                e.mem_write(statBuf, res);
                ret = 0n;
              }
            }
            break;
          }
          case 8: {
            // lseek(int fd, off_t offset, int whence)
            const fd = asI32(a1);
            const offset = asI64(a2);
            const whence = asI32(a3);
            ret = fd >= 3 ? fds.lseek(fd, offset, whence) : BigInt(EINVAL);
            break;
          }
          case 9: {
            // mmap: bump allocator inside the emulator address space (zero-filled
            // to match Linux MAP_ANONYMOUS semantics across reused Wasm instances).
            const size = up(Math.min(Number(a2), MMAP_CAP));
            const addr = nextMap;
            nextMap += size;
            mapZeroed(e, addr, size, uc.PROT_ALL);
            ret = BigInt(addr);
            break;
          }
          case 11: {
            // munmap: intentional host no-op returning 0 so the Stage 5 GC/cleanup
            // does not abort on non-zero return. Does NOT free memory in Wasm or
            // mitigate GC fragmentation; guest mappings are only dropped on e.close().
            ret = 0n;
            break;
          }
          case 12: {
            // brk: minimal compatibility stub (sillyc-stage5 uses mmap)
            ret = a1 === 0n ? BigInt(MMAP_BASE) : a1;
            break;
          }
          case 60: {
            // exit(int status)
            exitCode = asI32(a1) & 0xff;
            ret = 0n;
            e.emu_stop();
            break;
          }
          case 257: {
            // openat(int dirfd, const char *pathname, int flags, mode_t mode)
            touchedVfs = true;
            const dirfd = asI32(a1); // handles 0xffffff9c (-100) and -100n alike
            const pathOrErr = readCString(e, Number(a2));
            if (typeof pathOrErr === "number") {
              ret = BigInt(pathOrErr);
            } else {
              const flags = asI32(a3);
              const mode = asI32(a4);
              ret = BigInt(fds.openat(dirfd, pathOrErr, flags, mode));
            }
            break;
          }
          default: {
            recordUnsupportedSyscall(opts.unsupported, num, opts.phase);
            ret = BigInt(ENOSYS);
            break;
          }
        }
        W(uc.X86_REG_RAX, ret);
      },
      0,
      1,
      0,
      uc.X86_INS_SYSCALL,
    );

    e.emu_start(start, 0, 0, opts.maxInsns);
  } catch (err) {
    let rip = "?";
    try { rip = (e.reg_read_i64(uc.X86_REG_RIP) as bigint).toString(16); } catch { /* ignore */ }
    error = `fallo del emulador en 0x${rip}: ${err instanceof Error ? err.message : String(err)}`;
  } finally {
    fds.closeAll();
    e.close();
  }
  return { stdout: concat(stdout), stderr: concat(stderr), exitCode, error, snapshot };
}

/* ---------------- compiler (sillyc-stage5) ---------------- */

let compilerElf: Uint8Array | null = null;
let compilerSnapshot: Snapshot | null = null;

export function invalidateCompilerSnapshot(): void {
  compilerSnapshot = null;
}

interface Compiled {
  ok: boolean;
  elf: Uint8Array | null;
  stderr: string;
  exitCode: number | null;
  error: string | null;
  snapshotReused: boolean;
}

async function compileWithStage5(
  source: string,
  vfs: VfsStore,
  unsupported: UnsupportedSyscallRecord[],
  phase: Phase,
): Promise<Compiled> {
  compilerElf ??= fromBase64(compilerBase64);
  const reused = compilerSnapshot !== null;
  phase(
    reused
      ? "Compilando con sillyc-stage5 (snapshot reutilizado)…"
      : "Arrancando sillyc-stage5 en el emulador (primera compilación, ~45 s)…",
  );
  const r = await executeElf({
    elf: compilerElf,
    stdin: encoder.encode(source),
    maxInsns: 0,
    phase: "compilación",
    vfs,
    unsupported,
    snapshot: compilerSnapshot,
    takeSnapshot: !reused,
  });
  if (!reused && !r.error && r.snapshot) {
    compilerSnapshot = r.snapshot;
  }
  const stderr = decoder.decode(r.stderr);
  if (r.error) {
    return { ok: false, elf: null, stderr, exitCode: r.exitCode, error: r.error, snapshotReused: reused };
  }
  if (r.exitCode !== 0) {
    const trimmed = stderr.trim();
    return {
      ok: false,
      elf: null,
      stderr,
      exitCode: r.exitCode,
      error: trimmed || `sillyc-stage5 terminó con código ${r.exitCode}`,
      snapshotReused: reused,
    };
  }
  return { ok: true, elf: r.stdout, stderr, exitCode: 0, error: null, snapshotReused: reused };
}

/* ---------------- public entry point ---------------- */

const lineOf = (msg: string) => {
  const m = msg.match(/line (\d+)/);
  return m ? Number(m[1]) : null;
};

export async function runSilly(
  source: string,
  input: string,
  files: VfsFileSnapshot[],
  phase: Phase,
  argv: string[] = [],
): Promise<RunResult> {
  const start = performance.now();
  const vfs = new VfsStore(files);
  const unsupported: UnsupportedSyscallRecord[] = [];
  const mustCompileLive = usesFilesOrImports(source);
  const hit = mustCompileLive ? undefined : prebuilt.find((p) => p.code === source);

  let elf: Uint8Array;
  let origin: RunResult["source"];
  let snapshotReused = false;
  let compileExitCode: number | null = 0;

  if (hit) {
    origin = "precompilado";
    if (!hit.ok || !hit.elf) {
      const error = hit.error ?? "error de compilación";
      return {
        ok: false,
        stdout: "",
        stderr: hit.error ? `${hit.error}\n` : "",
        error,
        line: lineOf(error),
        elfSize: 0,
        exitCode: 1,
        compileExitCode: 1,
        elapsed: performance.now() - start,
        source: origin,
        snapshotReused: false,
        unsupportedSyscalls: unsupported,
        files: vfs.snapshot(),
      };
    }
    elf = fromBase64(hit.elf);
  } else {
    origin = "en vivo";
    const c = await compileWithStage5(source, vfs, unsupported, phase);
    snapshotReused = c.snapshotReused;
    compileExitCode = c.exitCode;
    if (!c.ok || !c.elf) {
      const error = c.error ?? "error de compilación";
      return {
        ok: false,
        stdout: "",
        stderr: c.stderr,
        error,
        line: lineOf(error),
        elfSize: 0,
        exitCode: c.exitCode,
        compileExitCode: c.exitCode,
        elapsed: performance.now() - start,
        source: origin,
        snapshotReused,
        unsupportedSyscalls: unsupported,
        files: vfs.snapshot(),
      };
    }
    elf = c.elf;
  }

  phase("Ejecutando el ELF64 generado en Unicorn…");
  const r = await executeElf({
    elf,
    stdin: encoder.encode(input),
    maxInsns: PROGRAM_MAX_INSNS,
    phase: "ejecución",
    vfs,
    unsupported,
    argv,
  });

  const error =
    r.error ??
    (r.exitCode === null
      ? "límite de instrucciones del emulador alcanzado (200 M) sin sys_exit"
      : r.exitCode !== 0
        ? `el programa terminó con código ${r.exitCode}`
        : null);

  return {
    ok: error === null && r.exitCode === 0,
    stdout: decoder.decode(r.stdout),
    stderr: decoder.decode(r.stderr),
    error,
    line: error ? lineOf(error) : null,
    elfSize: elf.length,
    exitCode: r.exitCode,
    compileExitCode,
    elapsed: performance.now() - start,
    source: origin,
    snapshotReused,
    unsupportedSyscalls: unsupported,
    files: vfs.snapshot(),
  };
}
