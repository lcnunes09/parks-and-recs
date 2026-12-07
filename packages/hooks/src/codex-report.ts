import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { CODEX } from "./codex-mapping.ts";
import { projectNameFor } from "./project-name.ts";
import { runReporter } from "./reporter.ts";
import { sendNote } from "./send.ts";
import { readStdin } from "./stdin.ts";
import { codexRunsIn } from "./windows-codex.ts";

/*
 * Entry point OpenAI Codex runs for each hook: `node codex-report.ts <HookName> parks-and-recs-reporter`
 * (add-codex-agent), with `windows-app` after it when the Windows desktop app runs it through `wsl.exe`. Like the Claude Code reporter it prints nothing and always exits 0, so it can never block,
 * approve or change anything Codex does. It sends only to the office on this computer.
 */

const officeHome = process.env.OFFICE_HOME ?? join(homedir(), ".parks-and-recs");

await runReporter({
  hookName: process.argv[2] ?? "",
  tool: CODEX,
  // The Windows desktop app's hooks end with `windows-app` (connect-codex-windows-app); otherwise the terminal.
  runsIn: codexRunsIn(process.argv),
  readStdin,
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- the owner's own office folder
  readOfficeEnv: () => readFileSync(join(officeHome, "office.env"), "utf8"),
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- fixed file inside this package
  readRoster: () => readFileSync(new URL("../../../team/roster.yaml", import.meta.url), "utf8"),
  env: process.env,
  now: () => new Date(),
  projectFor: projectNameFor,
  send: sendNote,
});
process.exitCode = 0;
