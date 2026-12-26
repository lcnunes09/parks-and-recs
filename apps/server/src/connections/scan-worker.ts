import { parentPort, workerData } from "node:worker_threads";
import { REAL_SCAN_FILES, scanComputer, type ScanInput } from "./computer-scan.ts";

/**
 * Runs one computer scan in a thread of its own. The disk walk is plain blocking file reads; here it can take as long
 * as the disk needs without the office (its other thread) ever waiting for it.
 */
const input = workerData as Omit<ScanInput, "files">;
parentPort?.postMessage(scanComputer({ ...input, files: REAL_SCAN_FILES }));
