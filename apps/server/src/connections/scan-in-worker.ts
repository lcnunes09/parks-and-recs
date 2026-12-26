import { Worker } from "node:worker_threads";
import type { ComputerScan, ScanInput } from "./computer-scan.ts";

/** A scan that has not answered in this long is given up on (and its thread stopped), so a hung disk costs nothing. */
const GIVE_UP_MS = 120_000;

/** The same answer as `scanComputer`, found in a separate thread so the office never stops for the disk. */
export function scanInWorker(
  input: Omit<ScanInput, "files">,
  giveUpMs = GIVE_UP_MS,
  script: URL = new URL("./scan-worker.ts", import.meta.url),
): Promise<ComputerScan> {
  return new Promise((resolve, reject) => {
    // Only the two names a scan reads are handed over. Nothing else (no keys, no tokens) reaches the thread.
    const env = {
      ...(input.env.CLAUDE_CONFIG_DIR === undefined
        ? {}
        : { CLAUDE_CONFIG_DIR: input.env.CLAUDE_CONFIG_DIR }),
      ...(input.env.WSL_DISTRO_NAME === undefined ? {} : { WSL_DISTRO_NAME: input.env.WSL_DISTRO_NAME }),
    };
    const worker = new Worker(script, { workerData: { ...input, env } });
    const timer = setTimeout(() => {
      void worker.terminate();
      reject(new Error("the computer scan took too long"));
    }, giveUpMs);
    timer.unref();
    worker.once("message", (scan: ComputerScan) => {
      clearTimeout(timer);
      resolve(scan);
    });
    worker.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    worker.once("exit", () => {
      clearTimeout(timer);
      reject(new Error("the computer scan ended without an answer"));
    });
  });
}
