import { readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { runPlanLine } from "./plan-line-run.ts";
import { sendPlan } from "./send.ts";
import { readStdin } from "./stdin.ts";

/*
 * Entry point Claude Code runs as the status line: `node plan-line.ts parks-and-recs-reporter`. The last word is
 * the office's tag, so setup and disconnect can tell its own status line from yours. Always exits 0.
 */

const officeHome = process.env.OFFICE_HOME ?? join(homedir(), ".parks-and-recs");
const stampFile = join(officeHome, "plan-line.last");

await runPlanLine({
  readStdin,
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- the owner's own office folder
  readOfficeEnv: () => readFileSync(join(officeHome, "office.env"), "utf8"),
  env: process.env,
  now: () => Date.now(),
  readLastSent: () => {
    try {
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- the office's own stamp file
      const ms = Number(readFileSync(stampFile, "utf8"));
      return Number.isFinite(ms) ? ms : undefined;
    } catch {
      return undefined;
    }
  },
  writeLastSent: (ms) => {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- the office's own stamp file
    writeFileSync(stampFile, String(ms), { mode: 0o600 });
  },
  send: sendPlan,
  print: (text) => {
    process.stdout.write(`${text}\n`);
  },
});
process.exitCode = 0;
