import { Worker } from "node:worker_threads";
import type { ComputerScan, ScanInput } from "./computer-scan.ts";

/** A scan that has not answered in this long is given up on (and its thread stopped), so a hung disk costs nothing. */
const GIVE_UP_MS = 120_000;

/** The same answer as `scanComputer`, found in a separate thread so the office never stops for the disk. */
export function scanInWorker(
  input: Omit<ScanInput, "files">,
  giveUpMs = GIVE_UP_MS,
  script: URL = new URL("./scan-worker.ts", import.meta.url),
  /** Aborted when the office stops, so no thread outlives it. */
  stop?: AbortSignal,
): Promise<ComputerScan> {
  return new Promise((resolve, reject) => {
    // Only the two names a scan reads are handed over. Nothing else (no keys, no tokens) reaches the thread.
    const env = {
      ...(input.env.CLAUDE_CONFIG_DIR === undefined
        ? {}
        : { CLAUDE_CONFIG_DIR: input.env.CLAUDE_CONFIG_DIR }),
      ...(input.env.WSL_DISTRO_NAME === undefined ? {} : { WSL_DISTRO_NAME: input.env.WSL_DISTRO_NAME }),
    };
    // `env` here is what the thread sees as its whole environment: without it the thread would copy every name and
    // value of this one (the office's key included).
    const worker = new Worker(script, { workerData: { ...input, env }, env });
    let settled = false;
    const end = (finish: () => void): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      stop?.removeEventListener("abort", onStop);
      finish();
    };
    const timer = setTimeout(() => {
      end(() => {
        void worker.terminate();
        reject(new Error("the computer scan took too long"));
      });
    }, giveUpMs);
    timer.unref();
    const onStop = (): void => {
      end(() => {
        void worker.terminate();
        reject(new Error("the office stopped"));
      });
    };
    if (stop?.aborted === true) onStop();
    else stop?.addEventListener("abort", onStop);
    worker.once("message", (scan: ComputerScan) => {
      end(() => {
        resolve(scan);
      });
    });
    worker.once("error", (error) => {
      end(() => {
        reject(error);
      });
    });
    worker.once("exit", () => {
      end(() => {
        reject(new Error("the computer scan ended without an answer"));
      });
    });
  });
}
