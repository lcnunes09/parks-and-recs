/**
 * The first half of `parks-update` (update-from-any-branch): get the project folder to the latest `main` without
 * ever losing anything, then run the usual install and update from the right folder.
 *
 * THIS FILE MUST STAY SELF-CONTAINED. The shell command fetches it straight from GitHub's `main` each time and
 * pipes it into node, so it works from a folder left on any old branch, and so a change here reaches every
 * computer without touching anyone's shell settings. That is why it imports only Node's own modules, and why it
 * reads nothing from stdin (stdin is where the script itself arrives).
 *
 * Safety rules, each with a test:
 *  - Only these git commands may change anything: `fetch`, `switch`, `merge --ff-only`, and `worktree add` /
 *    `checkout --detach` inside the separate copy. Never reset, clean, stash, delete a branch or force anything.
 *  - Unsaved changes are never carried to another branch, and a folder that cannot be moved safely is left exactly
 *    as it is while the update runs from a separate clean copy of main.
 */
import { execFile, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

/** Runs one git command in a folder and returns its trimmed output; rejects when git fails. */
export type GitRunner = (args: string[], cwd: string) => Promise<string>;

export function realGit(args: string[], cwd: string, env: NodeJS.ProcessEnv = process.env): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile("git", args, { cwd, env, encoding: "utf8" }, (error, stdout, stderr) => {
      if (error === null) resolve(stdout.trim());
      else reject(new Error(`git ${args[0] ?? ""} failed: ${stderr.trim() || error.message}`));
    });
  });
}

/** An ordinary stop with a message meant for you: printed as it is, with no stack trace. */
export class StopError extends Error {}

/** How your own `main` compares with GitHub's: nothing, level, behind, ahead, or both. */
export type MainState = "missing" | "same" | "behind" | "ahead" | "diverged";

export interface Facts {
  /** The current branch, or "HEAD" when the folder is not on a branch. */
  branch: string;
  /** Not on a branch, and no branch or GitHub copy holds this position (leaving it would strand the work). */
  detachedOrphan: boolean;
  /** Changes to saved files that are not committed. */
  unsaved: boolean;
  main: MainState;
  /** Commits on the current position that exist on no GitHub branch. */
  localOnly: number;
}

export type CopyReason = "unsaved" | "main_ahead" | "detached_work" | "blocked";

export type Plan =
  | { action: "catch_up" }
  | { action: "switch"; from: string; localOnly: number }
  | { action: "copy"; reason: CopyReason };

/** The whole decision, as a pure function of facts so every situation is a one-line test. */
export function planSync(facts: Facts): Plan {
  if (facts.unsaved) return { action: "copy", reason: "unsaved" };
  if (facts.main === "ahead" || facts.main === "diverged") return { action: "copy", reason: "main_ahead" };
  if (facts.detachedOrphan) return { action: "copy", reason: "detached_work" };
  if (facts.branch === "main") return { action: "catch_up" };
  return { action: "switch", from: facts.branch, localOnly: facts.localOnly };
}

const plural = (count: number, word: string) => `${String(count)} ${word}${count === 1 ? "" : "s"}`;

function leftAloneMessage(reason: CopyReason, copy: string): string {
  /* eslint-disable security/detect-object-injection -- `reason` is one of four fixed words, never outside text */
  const why = {
    unsaved: "Your project folder has changes you have not saved, so it was left exactly as it is.",
    main_ahead: `Your main has changes GitHub does not have, so your folder was left exactly as it is.`,
    detached_work:
      "Your project folder is on a position that no branch holds, so it was left exactly as it is.",
    blocked:
      "Git would not move your project folder to main without overwriting a file, so it was left as it is.",
  }[reason];
  const next = {
    unsaved: "To see them, run: git status",
    main_ahead: "To see them, run: git log origin/main..main",
    detached_work: "To keep that work, run: git switch -c my-work",
    blocked: "To see what is in the way, run: git status",
  }[reason];
  /* eslint-enable security/detect-object-injection */
  return `${why} This update ran from a separate clean copy of main instead (${copy}). ${next}`;
}

async function gatherFacts(git: GitRunner, cwd: string): Promise<Facts> {
  const branch = await git(["rev-parse", "--abbrev-ref", "HEAD"], cwd);
  const unsaved = (await git(["status", "--porcelain", "--untracked-files=no"], cwd)) !== "";
  let main: MainState = "missing";
  if (
    await git(["rev-parse", "--verify", "--quiet", "refs/heads/main"], cwd).then(
      () => true,
      () => false,
    )
  ) {
    const [ahead = 0, behind = 0] = (
      await git(["rev-list", "--left-right", "--count", "main...origin/main"], cwd)
    )
      .split(/\s+/)
      .map(Number);
    main = ahead > 0 && behind > 0 ? "diverged" : ahead > 0 ? "ahead" : behind > 0 ? "behind" : "same";
  }
  const localOnly = Number(await git(["rev-list", "--count", "HEAD", "--not", "--remotes"], cwd));
  const detachedOrphan =
    branch === "HEAD" &&
    (await git(["for-each-ref", "--contains", "HEAD", "refs/heads", "refs/remotes"], cwd)) === "";
  return { branch, detachedOrphan, unsaved, main, localOnly };
}

/** The separate copy: a second working folder of the same repository, kept only as a mirror of GitHub's main. */
async function useCopy(git: GitRunner, cwd: string, officeHome: string): Promise<string> {
  const copy = join(officeHome, "main-copy");
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- inside the office's own folder
  if (!existsSync(join(copy, ".git"))) {
    await git(["worktree", "add", "--detach", copy, "origin/main"], cwd);
    return copy;
  }
  if ((await git(["status", "--porcelain", "--untracked-files=no"], copy)) !== "") {
    throw new StopError(
      `The separate copy of main (${copy}) has changes someone made in it, so it was not updated and nothing was ` +
        `changed. To see them, run: git -C ${copy} status`,
    );
  }
  await git(["checkout", "--detach", "origin/main"], copy);
  return copy;
}

export interface PrepareOptions {
  git: GitRunner;
  /** Your project folder. */
  cwd: string;
  /** The office's own folder (`~/.parks-and-recs`), where the separate copy lives. */
  officeHome: string;
  log: (message: string) => void;
}

/** Brings the right folder to the latest main and returns it: your own folder, or the separate clean copy. */
export async function prepareFolder(options: PrepareOptions): Promise<string> {
  const { git, cwd, officeHome, log } = options;
  try {
    await git(["fetch", "-q", "origin", "main"], cwd);
  } catch {
    throw new StopError(
      "Could not reach GitHub, so nothing was changed. Check your connection and run parks-update again.",
    );
  }
  const facts = await gatherFacts(git, cwd);
  let plan = planSync(facts);

  if (plan.action !== "copy") {
    try {
      if (plan.action === "switch") {
        const args =
          facts.main === "missing" ? ["switch", "--track", "-c", "main", "origin/main"] : ["switch", "main"];
        await git(args, cwd);
      }
      // A fresh branch made from GitHub's main is already level; otherwise catch up without ever merging.
      if (facts.main !== "missing") await git(["merge", "--ff-only", "origin/main"], cwd);
    } catch {
      plan = { action: "copy", reason: "blocked" };
    }
  }

  if (plan.action === "catch_up") {
    log("Your project folder is up to date with GitHub's main.");
    return cwd;
  }
  if (plan.action === "switch") {
    const kept =
      plan.localOnly > 0
        ? `it has ${plural(plan.localOnly, "change")} that GitHub does not have, so keep it until you push them.`
        : "nothing on it is lost.";
    log(
      `Moved your project folder from the branch "${plan.from}" to main and brought it up to date with GitHub's ` +
        `main. The branch is still there; ${kept}`,
    );
    return cwd;
  }
  const copy = await useCopy(git, cwd, officeHome);
  log(leftAloneMessage(plan.reason, copy));
  return copy;
}

export interface MainOptions {
  cwd: string;
  officeHome: string;
  prepare: () => Promise<string>;
  runCommand: (command: string, args: string[], cwd: string) => Promise<number>;
  log: (message: string) => void;
}

/** The whole command: choose the folder, install exactly what the lock file says, then run the update there. */
export async function main(options: MainOptions): Promise<number> {
  const { prepare, runCommand, log } = options;
  let folder: string;
  try {
    folder = await prepare();
  } catch (error) {
    log(
      error instanceof StopError
        ? error.message
        : `The project folder could not be brought up to date: ${String(error)}`,
    );
    return 1;
  }
  const steps: [string, string[]][] = [
    ["npx", ["-y", "npm@12.2.3", "ci"]],
    ["npm", ["run", "office:update"]],
  ];
  for (const [command, args] of steps) {
    const code = await runCommand(command, args, folder);
    if (code !== 0) return code;
  }
  return 0;
}

/* v8 ignore start -- the real process wiring: starts programs and exits, so tests cover what it calls instead */
function runInherited(command: string, args: string[], cwd: string): Promise<number> {
  return new Promise((resolve) => {
    const child = spawn(command, args, { cwd, stdio: "inherit" });
    child.on("error", () => {
      resolve(1);
    });
    child.on("close", (code) => {
      resolve(code ?? 1);
    });
  });
}

// Runs only when started by the shell command (`node - <folder>`), never when a test imports this file.
if (process.argv[1] === "-") {
  const cwd = process.argv[2] ?? process.cwd();
  const officeHome = process.env.OFFICE_HOME ?? join(homedir(), ".parks-and-recs");
  const log = (message: string) => {
    console.log(message);
  };
  process.exitCode = await main({
    cwd,
    officeHome,
    prepare: () => prepareFolder({ git: realGit, cwd, officeHome, log }),
    runCommand: runInherited,
    log,
  });
}
/* v8 ignore stop */
