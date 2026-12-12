import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type Facts, type GitRunner, main, planSync, prepareFolder, realGit, StopError } from "./launcher.ts";

/** The choices, one row per situation in the spec (update-from-any-branch). */
describe("planSync", () => {
  const base: Facts = { branch: "main", detachedOrphan: false, unsaved: false, main: "same", localOnly: 0 };

  it("Already on main: catches up", () => {
    expect(planSync(base)).toEqual({ action: "catch_up" });
    expect(planSync({ ...base, main: "behind" })).toEqual({ action: "catch_up" });
  });

  it("Left on a leftover branch with nothing unsaved: moves to main and says what it left", () => {
    expect(planSync({ ...base, branch: "old-idea", main: "behind", localOnly: 3 })).toEqual({
      action: "switch",
      from: "old-idea",
      localOnly: 3,
    });
    expect(planSync({ ...base, branch: "old-idea", main: "missing" })).toEqual({
      action: "switch",
      from: "old-idea",
      localOnly: 0,
    });
  });

  it("Unsaved changes: uses the separate copy, whatever the branch", () => {
    expect(planSync({ ...base, unsaved: true })).toEqual({ action: "copy", reason: "unsaved" });
    expect(planSync({ ...base, branch: "x", unsaved: true })).toEqual({ action: "copy", reason: "unsaved" });
  });

  it("Main has changes GitHub does not have, or cannot simply catch up: uses the copy", () => {
    expect(planSync({ ...base, main: "ahead" })).toEqual({ action: "copy", reason: "main_ahead" });
    expect(planSync({ ...base, branch: "x", main: "diverged" })).toEqual({
      action: "copy",
      reason: "main_ahead",
    });
  });

  it("A detached position that no branch holds is never walked away from", () => {
    expect(planSync({ ...base, branch: "HEAD", detachedOrphan: true })).toEqual({
      action: "copy",
      reason: "detached_work",
    });
    expect(planSync({ ...base, branch: "HEAD", detachedOrphan: false, main: "behind" })).toEqual({
      action: "switch",
      from: "HEAD",
      localOnly: 0,
    });
  });
});

/** Real git against temporary repositories: a "GitHub" (bare), and a clone of it. */
describe("prepareFolder against real repositories", () => {
  let root: string;
  let clone: string;
  let home: string;
  let origin: string;
  const calls: string[][] = [];
  const logs: string[] = [];

  const env = {
    ...process.env,
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_SYSTEM: "/dev/null",
    GIT_AUTHOR_NAME: "t",
    GIT_AUTHOR_EMAIL: "t@example.test",
    GIT_COMMITTER_NAME: "t",
    GIT_COMMITTER_EMAIL: "t@example.test",
  };
  const git = (cwd: string, ...args: string[]) =>
    execFileSync("git", args, { cwd, env, encoding: "utf8" }).trim();
  /** The real runner, recording every argument list so a test can prove nothing destructive ran. */
  const runner: GitRunner = (args, cwd) => {
    calls.push(args);
    return realGit(args, cwd, env);
  };
  const commit = (cwd: string, file: string, text: string) => {
    writeFileSync(join(cwd, file), text);
    git(cwd, "add", file);
    git(cwd, "commit", "-q", "-m", `change ${file}`);
  };
  /** Someone else puts one more change on GitHub's main (through a second clone). */
  const pushNewMain = () => {
    const other = join(root, "other");
    if (!existsSync(other)) git(root, "clone", "-q", origin, other);
    commit(other, `news-${String(Date.now())}-${String(Math.random())}.txt`, "news");
    git(other, "push", "-q", "origin", "main");
    git(clone, "fetch", "-q", "origin", "main");
  };

  beforeEach(() => {
    calls.length = 0;
    logs.length = 0;
    root = mkdtempSync(join(tmpdir(), "launcher-"));
    origin = join(root, "origin.git");
    clone = join(root, "clone");
    home = join(root, "office-home");
    mkdirSync(home);
    git(root, "init", "-q", "--bare", "-b", "main", origin);
    git(root, "clone", "-q", origin, clone);
    git(clone, "checkout", "-q", "-B", "main");
    commit(clone, "a.txt", "one");
    git(clone, "push", "-q", "-u", "origin", "main");
  });
  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  const prepare = () =>
    prepareFolder({ git: runner, cwd: clone, officeHome: home, log: (m) => logs.push(m) });

  it("Already on main: catches up and says so in one line", async () => {
    pushNewMain();
    const folder = await prepare();
    expect(folder).toBe(clone);
    expect(git(clone, "rev-parse", "HEAD")).toBe(git(clone, "rev-parse", "origin/main"));
    expect(logs.join("\n")).toMatch(/up to date with GitHub's main/i);
  });

  it("Left on a leftover branch with no remote: moves to main, catches up, and the branch keeps its commits", async () => {
    git(clone, "checkout", "-q", "-b", "old-idea");
    commit(clone, "idea.txt", "work only here");
    const ideaHead = git(clone, "rev-parse", "HEAD");
    pushNewMain();
    const folder = await prepare();
    expect(folder).toBe(clone);
    expect(git(clone, "rev-parse", "--abbrev-ref", "HEAD")).toBe("main");
    expect(git(clone, "rev-parse", "HEAD")).toBe(git(clone, "rev-parse", "origin/main"));
    expect(git(clone, "rev-parse", "old-idea")).toBe(ideaHead);
    const text = logs.join("\n");
    expect(text).toContain("old-idea");
    expect(text).toMatch(/still there/i);
    expect(text).toMatch(/1 change.*GitHub does not have/i);
  });

  it("Unsaved changes: the folder is left byte for byte as it was and the copy is used", async () => {
    git(clone, "checkout", "-q", "-b", "wip");
    writeFileSync(join(clone, "a.txt"), "edited and not saved");
    pushNewMain();
    const folder = await prepare();
    expect(folder).toBe(join(home, "main-copy"));
    expect(git(clone, "rev-parse", "--abbrev-ref", "HEAD")).toBe("wip");
    expect(readFileSync(join(clone, "a.txt"), "utf8")).toBe("edited and not saved");
    expect(git(folder, "rev-parse", "HEAD")).toBe(git(clone, "rev-parse", "origin/main"));
    const text = logs.join("\n");
    expect(text).toMatch(/not saved/i);
    expect(text).toContain("git status");
  });

  it("Main has changes GitHub does not have: folder untouched, copy used, one command named", async () => {
    commit(clone, "mine.txt", "local only");
    const mine = git(clone, "rev-parse", "HEAD");
    pushNewMain();
    const folder = await prepare();
    expect(folder).toBe(join(home, "main-copy"));
    expect(git(clone, "rev-parse", "main")).toBe(mine);
    expect(logs.join("\n")).toContain("git log origin/main..main");
  });

  it("The copy is reused on the next update and brought to the latest main", async () => {
    writeFileSync(join(clone, "a.txt"), "edited");
    const first = await prepare();
    pushNewMain();
    const second = await prepare();
    expect(second).toBe(first);
    expect(git(second, "rev-parse", "HEAD")).toBe(git(clone, "rev-parse", "origin/main"));
  });

  it("A copy someone changed is never overwritten: the update stops and says so", async () => {
    writeFileSync(join(clone, "a.txt"), "edited");
    const copy = await prepare();
    writeFileSync(join(copy, "a.txt"), "changed in the copy");
    pushNewMain();
    await expect(prepare()).rejects.toBeInstanceOf(StopError);
    expect(readFileSync(join(copy, "a.txt"), "utf8")).toBe("changed in the copy");
  });

  it("A position no branch holds is not left, so the copy is used", async () => {
    commit(clone, "loose.txt", "x");
    git(clone, "checkout", "-q", "--detach");
    git(clone, "branch", "-q", "-D", "main");
    git(clone, "fetch", "-q", "origin", "main");
    const here = git(clone, "rev-parse", "HEAD");
    const folder = await prepare();
    expect(folder).toBe(join(home, "main-copy"));
    expect(git(clone, "rev-parse", "HEAD")).toBe(here);
  });

  it("A clone with no local main at all gets one from GitHub's main", async () => {
    git(clone, "checkout", "-q", "-b", "other");
    git(clone, "branch", "-q", "-D", "main");
    const folder = await prepare();
    expect(folder).toBe(clone);
    expect(git(clone, "rev-parse", "--abbrev-ref", "HEAD")).toBe("main");
  });

  it("Never runs a destructive git command", async () => {
    git(clone, "checkout", "-q", "-b", "old-idea");
    commit(clone, "idea.txt", "x");
    await prepare();
    writeFileSync(join(clone, "a.txt"), "edited");
    git(clone, "checkout", "-q", "main");
    writeFileSync(join(clone, "a.txt"), "edited again");
    await prepare();
    pushNewMain();
    await prepare();
    // Only these may ever change anything; every other word of every command is checked against the bad list.
    const never = ["reset", "clean", "stash", "restore", "rm", "--force", "-f", "--hard", "-D", "-d"];
    for (const args of calls) {
      for (const word of args) expect(never, args.join(" ")).not.toContain(word);
      expect(args.slice(0, 2)).not.toEqual(["worktree", "remove"]);
    }
  });
});

describe("prepareFolder when GitHub cannot be reached", () => {
  it("changes nothing and stops with one plain line", async () => {
    const seen: string[][] = [];
    const failing: GitRunner = (args) => {
      seen.push(args);
      return args[0] === "fetch" ? Promise.reject(new Error("no network")) : Promise.resolve("");
    };
    await expect(
      prepareFolder({ git: failing, cwd: "/x", officeHome: "/y", log: () => undefined }),
    ).rejects.toThrow(/could not reach GitHub/i);
    expect(seen.map((a) => a[0])).toEqual(["fetch"]);
  });
});

describe("main (the whole command)", () => {
  const run = async (folder: string, results: number[]) => {
    const commands: { command: string; args: string[]; cwd: string }[] = [];
    const logs: string[] = [];
    let i = 0;
    const code = await main({
      cwd: "/clone",
      officeHome: "/home",
      prepare: () => Promise.resolve(folder),
      runCommand: (command, args, cwd) => {
        commands.push({ command, args, cwd });
        return Promise.resolve(results[i++] ?? 0);
      },
      log: (m) => logs.push(m),
    });
    return { code, commands, logs };
  };

  it("installs and updates from the chosen folder, in that order", async () => {
    const { code, commands } = await run("/home/main-copy", []);
    expect(code).toBe(0);
    expect(commands).toEqual([
      { command: "npx", args: ["-y", "npm@12.2.3", "ci"], cwd: "/home/main-copy" },
      { command: "npm", args: ["run", "office:update"], cwd: "/home/main-copy" },
    ]);
  });

  it("stops at the first step that fails and keeps its exit code", async () => {
    const { code, commands } = await run("/clone", [3]);
    expect(code).toBe(3);
    expect(commands).toHaveLength(1);
  });

  it("a stopped preparation prints its message and runs nothing", async () => {
    const logs: string[] = [];
    const commands: string[] = [];
    const code = await main({
      cwd: "/clone",
      officeHome: "/home",
      prepare: () => Promise.reject(new StopError("Could not reach GitHub.")),
      runCommand: (c) => {
        commands.push(c);
        return Promise.resolve(0);
      },
      log: (m) => logs.push(m),
    });
    expect(code).toBe(1);
    expect(commands).toEqual([]);
    expect(logs).toEqual(["Could not reach GitHub."]);
  });
});
