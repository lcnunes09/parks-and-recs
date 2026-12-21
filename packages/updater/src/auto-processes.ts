/**
 * The real outside world for the update check and automatic mode (automatic-updates): git, the relay's public
 * answers, the running office, and the programs that apply an update. Like cloud-processes.ts it only calls out, so
 * it is left out of the coverage count; every decision it feeds is made in tested code.
 *
 * Every program is started with an argument list and no shell. Output is read, never printed: wrangler's and
 * git's can name an account. The computer key is never used here: it only reads what the relay shows without a key.
 */
/* eslint-disable security/detect-non-literal-fs-filename -- paths are inside this repository and the owner's own office folder */
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { hostname } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { FileAutoState, FileHistory, CloudSeenFile } from "./auto-files.ts";
import type { AutoPorts } from "./auto-update.ts";
import { FileCloudState, GitRepo, OfficeEnvSettings, readSetting } from "./cloud-adapters.ts";
import { ScriptReporter, Wrangler } from "./cloud-processes.ts";
import { gatherFacts, type FactPorts } from "./gather-facts.ts";
import { GitHubReleases, localTime } from "./github-releases.ts";
import { updateRepoFor } from "./update-repo-source.ts";
import { classifyPull } from "./pull-result.ts";
import { pinnedNpm } from "./pinned-npm.ts";
import { officeHome, runGh, SystemService, LocalHealthCheck, tarExtractor } from "./system-adapters.ts";
import { sha256File } from "./checksum.ts";
import { syncCloud } from "./sync-cloud.ts";
import { updateOffice } from "./update-office.ts";
import { FileVersionStore } from "./version-store.ts";
import type { UpdaterPorts } from "./ports.ts";

const run = promisify(execFile);

/** Files that ship in the office's release package: a merged change in any of them waits for a release. */
const SHIPPED = [
  "apps/server",
  "apps/web",
  "packages/core",
  "packages/hooks",
  "packages/updater",
  "team",
] as const;
const REQUEST_MS = 10_000;

export function updaterPorts(root: string): UpdaterPorts {
  const service = new SystemService();
  return {
    releases: new GitHubReleases(runGh, localTime, updateRepoFor(root)),
    hasher: { sha256: sha256File },
    versions: new FileVersionStore(officeHome(), tarExtractor),
    service,
    health: new LocalHealthCheck(undefined, undefined, () => service.hasFailed()),
    log: () => undefined,
  };
}

async function officeEnv(): Promise<string> {
  return readFile(join(officeHome(), "office.env"), "utf8").catch(() => "");
}

const get = async (url: string): Promise<Response> => fetch(url, { signal: AbortSignal.timeout(REQUEST_MS) });

export function realFactPorts(root: string): FactPorts {
  const home = officeHome();
  const repo = new GitRepo(root);
  const releases = new GitHubReleases(runGh, localTime, updateRepoFor(root));
  const versions = new FileVersionStore(home, tarExtractor);
  const wrangler = new Wrangler(root);
  const reporter = new ScriptReporter(root);
  const sync = new FileCloudState(home);
  const auto = new FileAutoState(home);
  const git = async (...args: string[]) =>
    (await run("git", args, { cwd: root, timeout: 120_000 })).stdout.trim();
  const relayUrl = async () => {
    const url = readSetting(await officeEnv(), "OFFICE_RELAY_URL");
    if (url === undefined || !url.startsWith("https://")) throw new Error("no relay");
    return url.replace(/\/$/, "");
  };
  return {
    now: () => new Date(),
    relayConfigured: () => new OfficeEnvSettings(home).relayConfigured(),
    git: {
      fetch: async () => {
        await git("fetch", "--quiet", "--tags", "origin", "main");
      },
      behindCount: async () => Number(await git("rev-list", "--count", "HEAD..origin/main")),
      unreleasedSince: async (tag) => {
        // The tag came from GitHub's answer and passed the same check as a folder name; never an option for git.
        if (!/^v\d+\.\d+\.\d+/.test(tag)) return undefined;
        try {
          return Number(await git("rev-list", "--count", `${tag}..origin/main`, "--", ...SHIPPED));
        } catch {
          return undefined;
        }
      },
      relayFingerprint: () => repo.relayFingerprint(),
      checkClean: () => repo.checkClean(),
    },
    releases: { latestTag: () => releases.latestTag(), runningTag: () => versions.current() },
    relay: {
      health: async () => {
        const answer = await get(`${await relayUrl()}/health`);
        if (!answer.ok) return undefined;
        const body = (await answer.json()) as { build?: unknown };
        return { build: typeof body.build === "string" ? body.build : undefined };
      },
      currentNote: async () => {
        const answer = await get(`${await relayUrl()}/reporter/current`);
        if (answer.status === 404) return "none";
        if (!answer.ok) return undefined;
        const { manifest } = (await answer.json()) as { manifest?: unknown };
        const fields = JSON.parse(String(manifest)) as { n?: unknown; sha256?: unknown };
        return typeof fields.n === "number" && typeof fields.sha256 === "string"
          ? { n: fields.n, sha256: fields.sha256 }
          : undefined;
      },
    },
    reporter: { builtChecksum: () => reporter.build() },
    cloudflare: { isSignedIn: () => wrangler.isSignedIn() },
    cloudSeen: { read: () => new CloudSeenFile(home).read() },
    publishedAt: async () => (await sync.read()).publishedAt,
    setupLine: async () => (await sync.read()).line,
    otherComputers: () => Promise.resolve([]),
    state: async () => ({ autoOn: (await auto.read()).on, updating: false }),
  };
}

/** How quiet the running office says it is, or nothing known when it is not running. */
async function officeQuiet(): Promise<{ idleForMs: number | undefined; approvalOpen: boolean }> {
  const text = await officeEnv();
  const token = readSetting(text, "OFFICE_TOKEN");
  const port = Number(readSetting(text, "OFFICE_PORT") ?? process.env.OFFICE_PORT ?? 4317);
  if (token === undefined || !Number.isInteger(port)) return { idleForMs: undefined, approvalOpen: false };
  try {
    const answer = await fetch(`http://127.0.0.1:${String(port)}/update-status`, {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(5_000),
    });
    const { quiet } = (await answer.json()) as { quiet?: { idleForMs?: unknown; approvalOpen?: unknown } };
    return {
      idleForMs: typeof quiet?.idleForMs === "number" ? quiet.idleForMs : undefined,
      approvalOpen: quiet?.approvalOpen === true,
    };
  } catch {
    // The office is not running: nothing to interrupt.
    return { idleForMs: undefined, approvalOpen: false };
  }
}

export function realAutoPorts(
  root: string,
  cloudPorts: Parameters<typeof syncCloud>[0],
  factPorts: FactPorts,
): AutoPorts {
  const home = officeHome();
  const ports = updaterPorts(root);
  return {
    state: new FileAutoState(home),
    history: new FileHistory(home, () => Date.now()),
    facts: { gather: () => gatherFacts(factPorts) },
    steps: {
      pullFastForward: async () => {
        try {
          await run("git", ["pull", "--ff-only", "--quiet"], { cwd: root, timeout: 300_000 });
          return "done";
        } catch (error) {
          return classifyPull(error);
        }
      },
      installDependencies: async () => {
        try {
          const { command, args } = pinnedNpm(["ci"]);
          await run(command, args, { cwd: root, timeout: 600_000 });
          return true;
        } catch {
          return false;
        }
      },
      syncCloud: () => syncCloud({ ...cloudPorts, log: () => undefined, now: () => new Date() }),
      updateRelease: async () => {
        const result = await updateOffice(ports);
        return ["updated", "up_to_date", "installed_not_running"].includes(result.status);
      },
    },
    office: {
      idleForMs: async () => (await officeQuiet()).idleForMs,
      approvalOpen: async () => (await officeQuiet()).approvalOpen,
    },
    computer: hostname(),
    now: () => Date.now(),
  };
}
