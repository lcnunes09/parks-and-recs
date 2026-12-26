import { parentPort } from "node:worker_threads";

// Reports which environment names are visible inside a scan thread.
parentPort?.postMessage({ keys: Object.keys(process.env) });
