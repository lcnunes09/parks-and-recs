import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { branchNameFor, featureFor, kindFor, realBranchReader } from "./branch-kind.ts";
import { installInCloud, trustFromEnv, type TeamAssets } from "./cloud-install.ts";
import { projectNameFor } from "./project-name.ts";
import { runReporter } from "./reporter.ts";
import { refreshReporter } from "./reporter-refresh.ts";
import { realRefreshPorts } from "./reporter-refresh-real.ts";
import { sendNote, sendToRelay } from "./send.ts";
import { realSessionLog } from "./session-log-role.ts";
import { runReleaseCommand } from "./release-ask.ts";
import { runRulesCommand } from "./rules-command.ts";
import { readRulesVersion, realRulesPorts } from "./rules-command-real.ts";
import { realSessionMemory } from "./session-memory.ts";
import { readStdin } from "./stdin.ts";
import { readUsage } from "./usage/read-usage.ts";
import { realUsageOptions } from "./usage/real-files.ts";

/*
 * The entry point of the single-file cloud reporter (one-teammate-per-thread). The release build bundles this file
 * with everything it needs and carries the team's definitions inside it (`__TEAM__`, filled in at build time), so a
 * cloud computer in any repository can run it with nothing but Node:
 *   node reporter.mjs install        (once, from the environment's setup line)
 *   node reporter.mjs <HookName> parks-and-recs-outside     (each hook, from the user settings it installed)
 * Like every reporter it prints nothing and always exits 0.
 */

declare const __TEAM__: TeamAssets & { readonly roster: string };

const officeHome = join(homedir(), ".parks-and-recs");
/** Where the installed reporter and what it trusts live in a cloud computer. */
const installedFolder = join(homedir(), ".claude", "parks-and-recs");

/** The number of the signed note this reporter came from, or nothing (an older pinned setup, or no file). */
function readBuild(): number | undefined {
  return realRefreshPorts(installedFolder).readTrust()?.n;
}

const sessionMemory = realSessionMemory(installedFolder);

/*
 * The two commands the Release keeper runs by hand (release-requests): `release-request <owner/name> [version]` and
 * `status <id>`. Each prints one plain line, and like every reporter command it always exits 0.
 */
const releaseSaid = await runReleaseCommand(process.argv.slice(2), {
  env: process.env,
  readSession: () => sessionMemory.read(),
  doFetch: fetch,
});

if (process.argv[2] === "rules") {
  // `rules` (projects-fetch-rules-themselves): the owner's signed rules, checked, or one fixed sentence. Exit 0 always.
  console.log(
    await runRulesCommand(realRulesPorts({ folder: installedFolder, cwd: process.cwd(), doFetch: fetch })),
  );
} else if (releaseSaid !== undefined) {
  console.log(releaseSaid);
} else if (process.argv[2] === "install") {
  try {
    const trust = trustFromEnv(process.env);
    const { agents, line } = installInCloud({
      home: homedir(),
      bundlePath: process.argv[1] ?? "",
      assets: __TEAM__,
      // The stable setup line hands over who to trust; the older pinned line does not, and then nothing is refreshed.
      ...(trust !== undefined ? { trust } : {}),
    });
    console.log(
      `Parks & Recs: cloud sessions in any project now report; ${String(agents)} team helpers are ready.`,
    );
    if (line === "not placed")
      console.log("Parks & Recs: the rules line could not be placed in this environment.");
  } catch {
    // A setup that cannot finish leaves the session as it was: it simply does not show in the office.
  }
} else {
  // At the start of a cloud session, look for a newer signed reporter; it takes effect from the next hook call.
  if (process.argv[2] === "SessionStart" && process.env.CLAUDE_CODE_REMOTE === "true") {
    await refreshReporter(realRefreshPorts(installedFolder));
  }
  await runReporter({
    hookName: process.argv[2] ?? "",
    readStdin,
    readOfficeEnv: () => "",
    readRoster: () => __TEAM__.roster,
    env: process.env,
    now: () => new Date(),
    projectFor: projectNameFor,
    send: sendNote,
    sendToRelay,
    readKind: (cwd) => kindFor(cwd, realBranchReader),
    readFeature: (cwd) => featureFor(cwd, realBranchReader),
    readBranch: (cwd) => branchNameFor(cwd, realBranchReader),
    readUsage: (target) => readUsage(target, realUsageOptions(process.env, officeHome)),
    cloudOnly: true,
    reporterBuild: readBuild,
    rulesRead: () => readRulesVersion(installedFolder),
    // A later note names the thread's role from its log when the first prompt could not (find-thread-role-reliably).
    sessionLog: realSessionLog(installedFolder),
    rememberSession: (session) => {
      sessionMemory.remember(session);
    },
    // Stays quiet when the session's own folder already reports (the repository's committed hooks), so nothing is sent twice.
    outside: true,
    readProjectSettings: () => {
      const opened = process.env.CLAUDE_PROJECT_DIR;
      if (opened === undefined) throw new Error("opening folder unknown");
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- the session's own project settings
      return readFileSync(join(opened, ".claude", "settings.json"), "utf8");
    },
  });
}
process.exitCode = 0;
