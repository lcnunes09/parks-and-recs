import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { parseGithubRepos, parseMaxExtras, parseRoster, parseThreadOrder } from "@parks-and-recs/core";
import { join } from "node:path";
import { scanLocalRepos } from "./setup/local-repos.ts";
import { realFolders } from "./setup/real-folders.ts";
import { loadConfig } from "./config.ts";
import { OFFICE_ROOT, startOffice } from "./office.ts";
import { createRulesPublishRunner, realExecute } from "./relay/rules-publish.ts";
import { runUpdateCheck } from "./updates/run-update-check.ts";
import { definitionReader } from "./team/definitions.ts";

// Entry point: `npm run office:start` and the background service run this file.
// eslint-disable-next-line security/detect-non-literal-fs-filename -- fixed path inside this package
const rosterText = readFileSync(new URL("../../../team/roster.yaml", import.meta.url), "utf8");
const roster = parseRoster(rosterText);
const threadOrder = parseThreadOrder(rosterText);
// No limit unless the team list sets `max_extras`; OFFICE_MAX_EXTRAS is the same setting for a test office.
const maxExtras =
  parseMaxExtras(rosterText) ?? parseMaxExtras(`max_extras: ${process.env.OFFICE_MAX_EXTRAS ?? ""}`);
// The repositories whose pull request state the office may read, read-only (none listed means not connected).
const githubRepos = parseGithubRepos(rosterText);
// This clone's own GitHub address: its pull requests are read without anything having to be listed.
const originUrl = (() => {
  try {
    return execFileSync("git", ["remote", "get-url", "origin"], {
      cwd: new URL("../../../", import.meta.url),
      encoding: "utf8",
      // A copy that is not a git folder (the installed release) is normal: keep git's complaint out of the log.
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return undefined; // not a git copy, such as a downloaded zip
  }
})();
const config = loadConfig(process.env, homedir());
// Repositories already kept in ~/dev (names only; each git config's origin line is all that is read), looked at
// again at most once a minute so the Control tower can offer the ones not read yet.
const foundRepos = (() => {
  const ttl = 60_000;
  let at = 0;
  let names: string[] = [];
  return () => {
    if (Date.now() - at > ttl) {
      names = scanLocalRepos(realFolders, [join(homedir(), "dev")]).map((f) => f.repo);
      at = Date.now();
    }
    return names;
  };
})();

const office = await startOffice({
  config,
  clock: { now: () => new Date() },
  roster: {
    agents: () => roster,
    threadOrder: () => threadOrder,
    ...(maxExtras !== undefined ? { maxExtras: () => maxExtras } : {}),
  },
  readDefinition: definitionReader(new URL("../../../team/agents/", import.meta.url)),
  // Looks for waiting updates when the office starts and a few times a day (read-only unless you turned auto on).
  githubRepos,
  foundRepos,
  ...(originUrl !== undefined ? { githubOriginUrl: originUrl } : {}),
  updateChecks: { run: runUpdateCheck(config.home) },
  rulesPublishing: createRulesPublishRunner({ execute: realExecute(OFFICE_ROOT) }),
  say: (message) => {
    console.log(message);
  },
  // One JSON line per note: type, agent and outcome only, never the note itself.
  writeLog: (line) => {
    console.log(JSON.stringify({ at: new Date().toISOString(), ...line }));
  },
  // One line per answer from the office: which agent and allow or deny, never what was asked.
  writeAnswer: (line) => {
    console.log(JSON.stringify({ at: new Date().toISOString(), ...line }));
  },
});
console.log(`Parks & Recs office is open at http://${office.address.host}:${office.address.port}`);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    void office.stop().then(() => process.exit(0));
  });
}
