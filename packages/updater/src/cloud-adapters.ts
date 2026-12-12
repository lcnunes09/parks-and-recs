/**
 * The real outside world for the cloud half of `parks-update` (one-step-update): git, wrangler, the reporter
 * scripts and the small file that remembers what this computer last did.
 *
 * Every program is started with an argument list and no shell, so no value can become a command. Their output is
 * read here and never printed: wrangler's can name the Cloudflare account, and the publish script is the only
 * place that handles the computer key.
 */
/* eslint-disable security/detect-non-literal-fs-filename -- paths are inside this repository and the owner's own office folder */
import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import type { CleanCheck, CloudSyncState, RepoPort, SettingsPort, StatePort } from "./sync-cloud.ts";

const run = promisify(execFile);

/** The files the relay and the reporter are built from. Unsaved changes in any of them stop the cloud steps. */
export const CLOUD_PATHS = ["apps/relay", "packages/core", "packages/hooks", "team", "scripts"] as const;

/**
 * `wrangler whoami` exits 0 even when you are signed out, so the answer is in its words. Reading is all we do
 * with them: they include the account's email, which must never be printed.
 */
export function saysSignedIn(whoamiOutput: string): boolean {
  return !/not authenticated|not logged in|not signed in/i.test(whoamiOutput);
}

/** Reads one setting from office.env text the way the shell and the office do: the last line wins. */
export function readSetting(envText: string, name: string): string | undefined {
  return envText
    .split(/\r?\n/)
    .map((line) => /^([A-Z_]+)=(.*)$/.exec(line.trim()))
    .filter((match) => match?.[1] === name)
    .at(-1)?.[2];
}

export class OfficeEnvSettings implements SettingsPort {
  private readonly officeHome: string;

  constructor(officeHome: string) {
    this.officeHome = officeHome;
  }

  relayConfigured(): boolean {
    let text: string;
    try {
      text = readFileSync(join(this.officeHome, "office.env"), "utf8");
    } catch {
      return false;
    }
    return (
      (readSetting(text, "OFFICE_RELAY_URL") ?? "") !== "" &&
      (readSetting(text, "OFFICE_RELAY_COMPUTER_KEY") ?? "") !== ""
    );
  }
}

export class GitRepo implements RepoPort {
  private readonly root: string;

  constructor(root: string) {
    this.root = root;
  }

  private async git(...args: string[]): Promise<string> {
    return (await run("git", args, { cwd: this.root })).stdout.trim();
  }

  async checkClean(): Promise<CleanCheck> {
    try {
      const branch = await this.git("rev-parse", "--abbrev-ref", "HEAD");
      // The separate clean copy that parks-update keeps sits on no branch ("HEAD"); the check below proves it is main.
      if (branch !== "main" && branch !== "HEAD")
        return { ok: false, why: `this folder is on the branch ${branch}, not main` };
      const [head, origin] = [
        await this.git("rev-parse", "HEAD"),
        await this.git("rev-parse", "origin/main"),
      ];
      if (head !== origin) return { ok: false, why: "this folder is not the same as main on GitHub" };
      if ((await this.git("status", "--porcelain", "--", ...CLOUD_PATHS)) !== "")
        return { ok: false, why: "there are unsaved changes in the relay or reporter files" };
      return { ok: true };
    } catch {
      return { ok: false, why: "this folder's git state could not be read" };
    }
  }

  /** Git's own hashes of the relay folder and the shared core it imports: they change exactly when a file does. */
  async relayFingerprint(): Promise<string> {
    return (await this.git("rev-parse", "HEAD:apps/relay", "HEAD:packages/core")).split(/\s+/).join("-");
  }
}

/** Reads the publish script's `--json` answer: the checksum and the cloud setup line (never a key). */
export function parsePublished(stdout: string): { hash: string; line: string } {
  const parsed: unknown = JSON.parse(stdout);
  if (
    typeof parsed !== "object" ||
    parsed === null ||
    !("hash" in parsed) ||
    !("line" in parsed) ||
    typeof parsed.hash !== "string" ||
    typeof parsed.line !== "string"
  )
    throw new Error("The publish script gave an answer that was not understood.");
  return { hash: parsed.hash, line: parsed.line };
}

/** What this computer last did, in `cloud-sync.json` in the office folder. It holds only fingerprints. */
export class FileCloudState implements StatePort {
  private readonly officeHome: string;
  private readonly file: string;

  constructor(officeHome: string) {
    this.officeHome = officeHome;
    this.file = join(officeHome, "cloud-sync.json");
  }

  async read(): Promise<CloudSyncState> {
    try {
      const parsed: unknown = JSON.parse(await readFile(this.file, "utf8"));
      if (typeof parsed !== "object" || parsed === null) return {};
      const state: CloudSyncState = {};
      if ("relay" in parsed && typeof parsed.relay === "string") state.relay = parsed.relay;
      if ("reporter" in parsed && typeof parsed.reporter === "string") state.reporter = parsed.reporter;
      if ("line" in parsed && typeof parsed.line === "string") state.line = parsed.line;
      if ("publishedAt" in parsed && typeof parsed.publishedAt === "string")
        state.publishedAt = parsed.publishedAt;
      return state;
    } catch {
      // Missing or damaged: start over, which only means one harmless repeat.
      return {};
    }
  }

  async write(state: CloudSyncState): Promise<void> {
    await mkdir(this.officeHome, { recursive: true });
    await writeFile(this.file, `${JSON.stringify(state)}\n`);
  }
}
