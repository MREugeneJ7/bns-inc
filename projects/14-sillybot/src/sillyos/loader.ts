import { SILLYOS_ASSETS_GZ_B64 } from "./assets";
import workerSource from "./worker.mjs?raw";

export interface SillyOSAssetBuffers {
  libBytes: ArrayBuffer;
  vgaBytes: ArrayBuffer;
  wasmBytes: ArrayBuffer;
  kernelBytes: ArrayBuffer;
  initrdBytes: ArrayBuffer;
}

export type SillyOSWorkerEvent =
  | { type: "status"; runId: number; stage: "loading-emulator" | "instantiating-wasm" | "booting"; detail: string }
  | { type: "serial"; runId: number; text: string; byteCount: number }
  | { type: "halted"; runId: number; exitCode: number | null }
  | { type: "stopped"; runId: number }
  | { type: "error"; runId: number; message: string };

let cachedAssets: Promise<SillyOSAssetBuffers> | null = null;
let cachedWorkerUrl: string | null = null;

function base64ToUint8(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const buf = new ArrayBuffer(bin.length);
  const out = new Uint8Array(buf);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function gunzipBase64(b64: string): Promise<ArrayBuffer> {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("Este navegador no soporta DecompressionStream('gzip'). Use Chromium 80+, Firefox 113+ o Safari 16.4+.");
  }
  const compressed = base64ToUint8(b64);
  const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("gzip"));
  return await new Response(stream).arrayBuffer();
}

export function loadSillyOSAssets(onProgress?: (detail: string) => void): Promise<SillyOSAssetBuffers> {
  if (!cachedAssets) {
    cachedAssets = (async () => {
      onProgress?.("Descomprimiendo emulador v64 (libv86 + bochs_vga + Wasm)…");
      const [libBytes, vgaBytes, wasmBytes] = await Promise.all([
        gunzipBase64(SILLYOS_ASSETS_GZ_B64.libv86),
        gunzipBase64(SILLYOS_ASSETS_GZ_B64.bochsVga),
        gunzipBase64(SILLYOS_ASSETS_GZ_B64.v86Wasm),
      ]);
      onProgress?.("Descomprimiendo sillyos.elf e initrd.tar…");
      const [kernelBytes, initrdBytes] = await Promise.all([
        gunzipBase64(SILLYOS_ASSETS_GZ_B64.kernelElf),
        gunzipBase64(SILLYOS_ASSETS_GZ_B64.initrdTar),
      ]);
      return { libBytes, vgaBytes, wasmBytes, kernelBytes, initrdBytes };
    })().catch((err) => {
      cachedAssets = null;
      throw err;
    });
  }
  return cachedAssets;
}

export function createSillyOSWorker(): Worker {
  if (!cachedWorkerUrl) {
    cachedWorkerUrl = URL.createObjectURL(new Blob([workerSource], { type: "text/javascript" }));
  }
  return new Worker(cachedWorkerUrl, { type: "module", name: "sillyos-v64" });
}
