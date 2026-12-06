import { spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SCRIPT = fileURLToPath(new URL("../../../../scripts/install-git-hooks.sh", import.meta.url));
const REAL_LEFTHOOK = fileURLToPath(new URL("../../../../node_modules/.bin/lefthook", import.meta.url));
const LEFTHOOK_YML = fileURLToPath(new URL("../../../../lefthook.yml", import.meta.url));

interface Scenario {
  /** A personal hooks folder in the global git config, as on the owner's computer. */
  readonly globalHooks?: boolean;
  /** A hooks folder already set for this copy only. */
  readonly localHooks?: string;
  /** Run inside a git copy (true) or a plain folder, like an unpacked release (false). */
  readonly gitRepo?: boolean;
  /** Use the real lefthook from node_modules instead of a pretend one. */
  readonly realLefthook?: boolean;
}

/**
 * Runs scripts/install-git-hooks.sh in a temporary folder with a temporary HOME, so the global git config it sees
 * is a throwaway one. A pretend lefthook logs how it was called; nothing touches this computer's git settings.
 */
function runInstall(scenario: Scenario = {}) {
  const root = mkdtempSync(join(tmpdir(), "parks-hooks-"));
  const home = join(root, "home");
  const shared = join(home, "my-git-hooks");
  const repo = join(root, "repo");
  const bin = join(root, "bin");
  const log = join(root, "log");
  for (const dir of [home, shared, repo, bin]) mkdirSync(dir, { recursive: true });
  writeFileSync(log, "");
  const env = {
    HOME: home,
    PATH: `${bin}:${dirname(process.execPath)}:/usr/bin:/bin`,
    GIT_CONFIG_NOSYSTEM: "1",
  };
  const git = (...args: string[]) =>
    spawnSync("git", args, { cwd: repo, env, encoding: "utf8" }).stdout.trim();

  if (scenario.globalHooks === true) git("config", "--global", "core.hooksPath", shared);
  if (scenario.gitRepo !== false) {
    git("init", "-q");
    writeFileSync(join(repo, "lefthook.yml"), readFileSync(LEFTHOOK_YML));
    if (scenario.localHooks !== undefined) git("config", "--local", "core.hooksPath", scenario.localHooks);
  }
  const lefthook = join(bin, "lefthook");
  writeFileSync(
    lefthook,
    scenario.realLefthook === true
      ? `#!/bin/sh\nexec "${REAL_LEFTHOOK}" "$@"\n`
      : `#!/bin/sh\necho "lefthook $*" >> "${log}"\n`,
  );
  chmodSync(lefthook, 0o755);
  const globalBefore = readGlobalConfig(home);

  const result = spawnSync("sh", [SCRIPT], { cwd: repo, env, encoding: "utf8" });
  return {
    ...result,
    lefthookCalls: readFileSync(log, "utf8"),
    localHooks: git("config", "--local", "--get", "core.hooksPath"),
    ownHooksFolder: join(repo, ".git", "hooks"),
    globalUnchanged: readGlobalConfig(home) === globalBefore,
    sharedFolderFiles: readdirSync(shared),
  };
}

function readGlobalConfig(home: string): string {
  const file = join(home, ".gitconfig");
  return existsSync(file) ? readFileSync(file, "utf8") : "";
}

describe("scripts/install-git-hooks.sh (npm's prepare step)", () => {
  it("installs the guard rails as usual when no hooks folder is set", () => {
    const run = runInstall();

    expect(run.status).toBe(0);
    expect(run.lefthookCalls).toBe("lefthook install\n");
    expect(run.localHooks).toBe("");
  });

  it("keeps this project's hooks in its own folder when a personal hooks folder is set globally", () => {
    const run = runInstall({ globalHooks: true });

    expect(run.status).toBe(0);
    expect(run.localHooks).toBe(run.ownHooksFolder);
    expect(run.lefthookCalls).toBe("lefthook install --force\n");
    expect(run.stdout).toContain("your other projects are not changed");
    expect(run.globalUnchanged).toBe(true);
  });

  it("re-points a hooks folder it set before, so a moved copy still works", () => {
    const run = runInstall({ globalHooks: true, localHooks: "/old/place/parks-and-recs/.git/hooks" });

    expect(run.status).toBe(0);
    expect(run.localHooks).toBe(run.ownHooksFolder);
    expect(run.lefthookCalls).toBe("lefthook install --force\n");
  });

  it("leaves a hooks folder chosen for this copy on purpose alone and skips the guard rails", () => {
    const run = runInstall({ localHooks: "/somewhere/else" });

    expect(run.status).toBe(0);
    expect(run.localHooks).toBe("/somewhere/else");
    expect(run.lefthookCalls).toBe("");
    expect(run.stdout).toContain("skipped");
  });

  it("skips quietly outside a git copy, such as an unpacked release", () => {
    const run = runInstall({ gitRepo: false });

    expect(run.status).toBe(0);
    expect(run.lefthookCalls).toBe("");
  });

  it("with the real lefthook: installs into this copy and never into the personal folder", () => {
    const run = runInstall({ globalHooks: true, realLefthook: true });

    expect(run.status, run.stderr).toBe(0);
    expect(readdirSync(run.ownHooksFolder)).toEqual(expect.arrayContaining(["pre-commit", "pre-push"]));
    expect(run.sharedFolderFiles).toEqual([]);
    expect(run.globalUnchanged).toBe(true);
    // lefthook's own message names the personal folder, which would be alarming; it is not shown on success.
    expect(run.stdout).not.toContain("my-git-hooks");
  });
});
