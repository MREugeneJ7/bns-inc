// Dedicated ES module Web Worker that runs speedyHKjournalist/v64 (x86_64)
// and boots the real SillyOS Multiboot1 kernel + USTAR initrd.
// Loaded via Blob URL by src/sillyos/loader.ts so Vite does not rewrite
// libv86.mjs internals and the entire app remains a single static HTML file.

let emulator = null;
let currentRunId = 0;
let serialBuf = [];
let flushTimer = null;
let lastExitCode = null;
const decoder = new TextDecoder("utf-8", { fatal: false });

// Capture v64's isa-debug-exit log ("Test exited with code 0x..") emitted
// right before it throws "HALT" on a guest write to port 0xF4.
const origConsoleLog = console.log.bind(console);
console.log = (...args) => {
  if (typeof args[0] === "string") {
    const m = args[0].match(/Test exited with code 0x([0-9a-fA-F]+)/);
    if (m) lastExitCode = parseInt(m[1], 16);
  }
  origConsoleLog(...args);
};

function flushSerial() {
  if (flushTimer !== null) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (serialBuf.length === 0) return;
  const bytes = new Uint8Array(serialBuf);
  serialBuf = [];
  const text = decoder.decode(bytes, { stream: true });
  if (text.length > 0) {
    self.postMessage({ type: "serial", runId: currentRunId, text, byteCount: bytes.length });
  }
}

function scheduleFlush(byte) {
  serialBuf.push(byte & 0xff);
  // Flush promptly on newline, space (prompt ends with "sillysh> "), or chunk cap.
  if (byte === 10 || byte === 32 || serialBuf.length >= 128) {
    flushSerial();
    return;
  }
  if (flushTimer === null) {
    flushTimer = setTimeout(flushSerial, 16);
  }
}

function isHaltError(err, message) {
  if (err === "HALT") return true;
  if (typeof message === "string" && /\bHALT\b/.test(message)) return true;
  return false;
}

function reportHalted() {
  flushSerial();
  self.postMessage({ type: "halted", runId: currentRunId, exitCode: lastExitCode });
}

self.addEventListener("error", (event) => {
  if (isHaltError(event.error, event.message)) {
    event.preventDefault();
    reportHalted();
    return;
  }
  flushSerial();
  event.preventDefault();
  self.postMessage({
    type: "error",
    runId: currentRunId,
    message: event.error instanceof Error ? event.error.message : (event.message || String(event.error)),
  });
});

self.addEventListener("unhandledrejection", (event) => {
  const reason = event.reason;
  if (isHaltError(reason, typeof reason === "string" ? reason : reason?.message)) {
    event.preventDefault();
    reportHalted();
    return;
  }
  flushSerial();
  event.preventDefault();
  self.postMessage({
    type: "error",
    runId: currentRunId,
    message: reason instanceof Error ? reason.message : String(reason),
  });
});

async function importFromBytes(bytes) {
  const url = URL.createObjectURL(new Blob([bytes], { type: "text/javascript" }));
  try {
    return await import(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

self.onmessage = async (event) => {
  const msg = event.data;
  if (!msg || typeof msg !== "object") return;

  if (msg.type === "serial") {
    if (emulator && msg.runId === currentRunId && typeof msg.data === "string") {
      emulator.serial0_send(msg.data);
    }
    return;
  }

  if (msg.type === "stop") {
    flushSerial();
    if (emulator) {
      const inst = emulator;
      emulator = null;
      try { await inst.destroy(); } catch { /* ignore */ }
    }
    return;
  }

  if (msg.type !== "boot") return;

  currentRunId = msg.runId;
  lastExitCode = null;
  serialBuf = [];
  const { runId, memoryMiB, libBytes, vgaBytes, wasmBytes, kernelBytes, initrdBytes } = msg;

  try {
    self.postMessage({ type: "status", runId, stage: "loading-emulator", detail: "Cargando módulo v64 y adaptador VGA…" });

    // Pre-register bochs_vga on globalThis.V86GraphicsAdapters before V86 init
    // so SillyOS writes to 0xB8000 (VGA text buffer) are handled cleanly with
    // zero dynamic plugin fetches.
    await importFromBytes(vgaBytes);
    const mod = await importFromBytes(libBytes);
    const V86 = mod.V86 || mod.default;
    if (typeof V86 !== "function") {
      throw new Error("libv86.mjs no exporta el constructor V86");
    }

    self.postMessage({
      type: "status",
      runId,
      stage: "instantiating-wasm",
      detail: `Instanciando núcleo x86-64 Wasm (${memoryMiB} MiB RAM)…`,
    });

    const wasmBuf = wasmBytes;
    emulator = new V86({
      wasm_fn: async (imports) => {
        const { instance } = await WebAssembly.instantiate(wasmBuf, imports);
        return instance.exports;
      },
      cpu_type: "x86_64",
      graphics_adapter: "bochs_vga",
      vram_size: 2 * 1024 * 1024,
      net_device: { type: "none" },
      audio_device: "none",
      memory_size: memoryMiB * 1024 * 1024,
      multiboot: { buffer: kernelBytes },
      initrd: { buffer: initrdBytes },
      autostart: true,
      disable_keyboard: true,
      disable_mouse: true,
      disable_speaker: true,
      uart0: true,
    });

    emulator.add_listener("emulator-ready", () => {
      if (runId !== currentRunId) return;
      self.postMessage({ type: "status", runId, stage: "booting", detail: "CPU x86-64 lista; arrancando kernel Multiboot1…" });
    });

    emulator.add_listener("emulator-started", () => {
      if (runId !== currentRunId) return;
      self.postMessage({ type: "status", runId, stage: "booting", detail: "Ejecutando boot_stub → long mode → SillyOS…" });
    });

    emulator.add_listener("emulator-stopped", () => {
      if (runId !== currentRunId) return;
      flushSerial();
      self.postMessage({ type: "stopped", runId });
    });

    emulator.add_listener("emulator-error", (err) => {
      if (runId !== currentRunId) return;
      flushSerial();
      if (isHaltError(err, err?.message)) {
        reportHalted();
        return;
      }
      self.postMessage({
        type: "error",
        runId,
        message: err instanceof Error ? err.message : String(err),
      });
    });

    emulator.add_listener("serial0-output-byte", (byte) => {
      if (runId !== currentRunId) return;
      scheduleFlush(byte);
    });
  } catch (err) {
    if (isHaltError(err, err?.message)) {
      reportHalted();
      return;
    }
    flushSerial();
    self.postMessage({
      type: "error",
      runId,
      message: err instanceof Error ? err.message : String(err),
    });
  }
};
