import { execFileSync } from "node:child_process";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { loadConfig } from "../config.ts";
import { githubReposCommand } from "./github-repos-command.ts";
import { githubReposStatus } from "./github-repos-status.ts";
import { githubPullRequestSource } from "../github/github-pull-requests.ts";
import { settingOf } from "./office-env-file.ts";
import { githubReposScan } from "./github-repos-scan.ts";
import { realFolders } from "./real-folders.ts";
import { realSetupSystem } from "./real-system.ts";

// `npm run office:github-repos -- add owner/name`: see github-repos-command.ts.
const repoDir = fileURLToPath(new URL("../../../../", import.meta.url)).replace(/\/$/, "");
const config = loadConfig(process.env, homedir());
const system = realSetupSystem(repoDir, config.home);
let originUrl: string | undefined;
try {
  originUrl = execFileSync("git", ["remote", "get-url", "origin"], { cwd: repoDir, encoding: "utf8" }).trim();
} catch {
  originUrl = undefined; // not a git copy, such as a downloaded zip
}
const args = process.argv.slice(2);
// No argument (or `scan`, or just `--root ...`) finds the repositories already on this computer; the rest is typed.
if (args[0] === "status") {
  const env = system.readFile(`${system.officeHome}/office.env`) ?? "";
  const source = githubPullRequestSource({ token: settingOf(env, "GITHUB_READ_TOKEN") ?? "" });
  const status = await githubReposStatus(system, originUrl, source, args[1]);
  for (const line of status.lines) console.log(line);
  if (!status.ok) process.exitCode = 1;
  process.exit();
}
const scanning = args.length === 0 || args[0] === "scan" || args[0]?.startsWith("--") === true;
const outcome = scanning
  ? await githubReposScan(system, realFolders, args, originUrl)
  : githubReposCommand(system, args, originUrl);
for (const line of outcome.lines) console.log(line);
if (!outcome.ok) process.exitCode = 1;
