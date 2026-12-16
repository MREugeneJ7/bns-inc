import { invalidateCompilerSnapshot, runSilly, type RunResult } from "./engine";
import type { VfsFileSnapshot } from "./vfs";

export type WorkerRequest =
  | { type: "run"; runId: number; source: string; input: string; files: VfsFileSnapshot[]; argv?: string[] }
  | { type: "invalidate" };

export type WorkerResponse =
  | { type: "phase"; runId: number; text: string }
  | { type: "result"; runId: number; result: RunResult };

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;
  if (msg.type === "invalidate") {
    invalidateCompilerSnapshot();
    return;
  }
  const { runId, source, input, files, argv } = msg;
  try {
    const result = await runSilly(
      source,
      input,
      files,
      (text) => {
        self.postMessage({ type: "phase", runId, text } satisfies WorkerResponse);
      },
      argv,
    );
    self.postMessage({ type: "result", runId, result } satisfies WorkerResponse);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    self.postMessage({
      type: "result",
      runId,
      result: {
        ok: false,
        stdout: "",
        stderr: "",
        error: message,
        line: null,
        elfSize: 0,
        exitCode: null,
        compileExitCode: null,
        elapsed: 0,
        source: "en vivo",
        snapshotReused: false,
        unsupportedSyscalls: [],
        files,
      },
    } satisfies WorkerResponse);
  }
};
