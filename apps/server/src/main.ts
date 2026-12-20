import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { parseGithubRepos, parseMaxExtras, parseRoster, parseThreadOrder } from "@parks-and-recs/core";
import { loadConfig } from "./config.ts";
import { startOffice } from "./office.ts";
import { runUpdateCheck } from "./updates/run-update-check.ts";
import { definitionReader } from "./team/definitions.ts";

// Entry point: `npm run office:start` and the background service run this file.
// eslint-disable-next-line security/detect-non-literal-fs-filename -- fixed path inside this package
const rosterText = readFileSync(new URL("../../../team/roster.yaml", import.meta.url), "utf8");
const roster = parseRoster(rosterText);
const threadOrder = parseThreadOrder(rosterText);
const maxExtras = parseMaxExtras(rosterText);
// The repositories whose pull request state the office may read, read-only (none listed means not connected).
const githubRepos = parseGithubRepos(rosterText);
// This clone's own GitHub address: its pull requests are read without anything having to be listed.
const originUrl = (() => {
  try {
    return execFileSync("git", ["remote", "get-url", "origin"], {
      cwd: new URL("../../../", import.meta.url),
      encoding: "utf8",
    }).trim();
  } catch {
    return undefined; // not a git copy, such as a downloaded zip
  }
})();
const config = loadConfig(process.env, homedir());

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
  ...(originUrl !== undefined ? { githubOriginUrl: originUrl } : {}),
  updateChecks: { run: runUpdateCheck(config.home) },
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
