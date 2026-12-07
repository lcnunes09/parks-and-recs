import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { runModelGate } from "./model-gate.ts";
import { projectNameFor } from "./project-name.ts";
import { askOffice } from "./send.ts";

/*
 * Entry point Claude Code runs before an agent starts a helper:
 * `node model-gate-cli.ts PreToolUse <tag>`. It prints nothing when the helper's model follows the house rule or
 * is approved, a "deny" when the owner pressed Deny, and an "ask" in every other case.
 */

/** A helper's input carries its whole prompt; only `model` and `subagent_type` are read. */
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
const teamFolder = new URL("../../../team/", import.meta.url);

const output = await runModelGate({
  readStdin,
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- the owner's own office folder
  readOfficeEnv: () => readFileSync(join(officeHome, "office.env"), "utf8"),
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- fixed file inside this repository
  readRoster: () => readFileSync(new URL("roster.yaml", teamFolder), "utf8"),
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- a plain file name checked by helperModel
  readDefinition: (file) => readFileSync(new URL(`agents/${file}`, teamFolder), "utf8"),
  env: process.env,
  now: () => new Date(),
  projectFor: projectNameFor,
  ask: askOffice,
});
if (output !== undefined) process.stdout.write(output);
process.exitCode = 0;
