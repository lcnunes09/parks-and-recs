import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { runAnswerHook } from "./answer-hook.ts";
import { projectNameFor } from "./project-name.ts";
import { askOffice } from "./send.ts";

/*
 * Entry point Claude Code runs on PermissionRequest when answering from the office is on:
 * `node answer.ts PermissionRequest parks-and-recs-reporter`. It prints Claude Code's decision only after your
 * press of Approve or Deny in the office; otherwise it prints nothing, and Claude Code asks you as usual.
 */

/** Tool inputs can be large (whole files); only the command or file path is read. */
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

const output = await runAnswerHook({
  readStdin,
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- the owner's own office folder
  readOfficeEnv: () => readFileSync(join(officeHome, "office.env"), "utf8"),
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- fixed file inside this package
  readRoster: () => readFileSync(new URL("../../../team/roster.yaml", import.meta.url), "utf8"),
  env: process.env,
  now: () => new Date(),
  projectFor: projectNameFor,
  ask: askOffice,
});
if (output !== undefined) process.stdout.write(output);
process.exitCode = 0;
