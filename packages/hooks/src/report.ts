import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { branchNameFor, featureFor, kindFor, realBranchReader } from "./branch-kind.ts";
import { projectNameFor } from "./project-name.ts";
import { runReporter } from "./reporter.ts";
import { sendNote, sendToRelay } from "./send.ts";
import { realSessionLog } from "./session-log-role.ts";
import { readStdin } from "./stdin.ts";
import { CLOUD_TAG, OUTSIDE_TAG } from "./settings.ts";
import { readUsage } from "./usage/read-usage.ts";
import { realUsageOptions } from "./usage/real-files.ts";

/*
 * Entry point Claude Code runs for each hook: `node report.ts <HookName> parks-and-recs-reporter`.
 * It prints nothing and always exits 0, so it can never block, approve or change anything.
 */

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
  // The kind of work the branch names, one word from a fixed list (one-teammate-per-thread).
  readKind: (cwd) => kindFor(cwd, realBranchReader),
  // The branch's topic, letters, numbers and dashes only (work-pipeline).
  readFeature: (cwd) => featureFor(cwd, realBranchReader),
  readBranch: (cwd) => branchNameFor(cwd, realBranchReader),
  // Token totals from the session's own log, numbers only (show-work-tokens).
  readUsage: (target) => readUsage(target, realUsageOptions(process.env, officeHome)),
  // A cloud thread's role, from its log, when the first prompt could not name it (find-thread-role-reliably).
  sessionLog: realSessionLog(join(officeHome, "cloud")),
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
