import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { projectNameFor } from "./project-name.ts";
import { runReporter } from "./reporter.ts";
import { sendNote, sendToRelay } from "./send.ts";
import { CLOUD_TAG, OUTSIDE_TAG } from "./settings.ts";

/*
 * Entry point Claude Code runs for each hook: `node report.ts <HookName> parks-and-recs-reporter`.
 * It prints nothing and always exits 0, so it can never block, approve or change anything.
 */

/** Tool inputs can be large (whole files). We never need them, so stop reading past 5 MB. */
const MAX_STDIN_BYTES = 5 * 1024 * 1024;

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of process.stdin as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_STDIN_BYTES) throw new Error("payload too large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

const officeHome = process.env.OFFICE_HOME ?? join(homedir(), ".parks-and-recs");

await runReporter({
  hookName: process.argv[2] ?? "",
  readStdin,
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- the owner's own office folder
  readOfficeEnv: () => readFileSync(join(officeHome, "office.env"), "utf8"),
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- fixed file inside this package
  readRoster: () => readFileSync(new URL("../../../team/roster.yaml", import.meta.url), "utf8"),
  env: process.env,
  now: () => new Date(),
  projectFor: projectNameFor,
  send: sendNote,
  sendToRelay,
  // The repository's committed hooks carry the cloud tag: they act only in a cloud session.
  cloudOnly: process.argv[3] === CLOUD_TAG || process.argv[3] === OUTSIDE_TAG,
  // The hooks set up above the repository stay quiet when the session's own folder already reports.
  outside: process.argv[3] === OUTSIDE_TAG,
  repoFolder: fileURLToPath(new URL("../../../", import.meta.url)).replace(/\/$/, ""),
  // Only the folder the session opened in, never the current one: a thread that moves into the repository later
  // has not loaded the repository's hooks.
  readProjectSettings: () => {
    const opened = process.env.CLAUDE_PROJECT_DIR;
    if (opened === undefined) throw new Error("opening folder unknown");
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- the session's own project settings
    return readFileSync(join(opened, ".claude", "settings.json"), "utf8");
  },
});
process.exitCode = 0;
