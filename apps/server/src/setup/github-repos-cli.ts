import { execFileSync } from "node:child_process";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { loadConfig } from "../config.ts";
import { githubReposCommand } from "./github-repos-command.ts";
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
const outcome = githubReposCommand(system, process.argv.slice(2), originUrl);
for (const line of outcome.lines) console.log(line);
if (!outcome.ok) process.exitCode = 1;
