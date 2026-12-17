import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  FileCloudState,
  GitRepo,
  OfficeEnvSettings,
  parsePublished,
  readSetting,
  saysSignedIn,
} from "./cloud-adapters.ts";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "parks-cloud-"));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("wrangler's signed-in answer (one-step-update)", () => {
  it("Signed out: wrangler exits 0 but says it is not authenticated", () => {
    expect(saysSignedIn("You are not authenticated. Please run `wrangler login`.")).toBe(false);
  });
  it("Signed in: anything else", () => {
    expect(saysSignedIn("You are logged in with an OAuth Token, associated with the email x@y.z.")).toBe(
      true,
    );
  });
});

describe("office settings (one-step-update)", () => {
  it("reads the last line of a setting, like the shell", () => {
    expect(readSetting("A=1\nOFFICE_RELAY_URL=old\nOFFICE_RELAY_URL=new\n", "OFFICE_RELAY_URL")).toBe("new");
  });

  it("No relay set up: false without office.env, with only the address, or with an empty key", () => {
    expect(new OfficeEnvSettings(dir).relayConfigured()).toBe(false);
    writeFileSync(join(dir, "office.env"), "OFFICE_RELAY_URL=https://r.example.dev\n");
    expect(new OfficeEnvSettings(dir).relayConfigured()).toBe(false);
    writeFileSync(
      join(dir, "office.env"),
      "OFFICE_RELAY_URL=https://r.example.dev\nOFFICE_RELAY_COMPUTER_KEY=\n",
    );
    expect(new OfficeEnvSettings(dir).relayConfigured()).toBe(false);
  });

  it("Relay set up: true with both the address and the computer key", () => {
    writeFileSync(
      join(dir, "office.env"),
      "OFFICE_RELAY_URL=https://r.example.dev\nOFFICE_RELAY_COMPUTER_KEY=abc\n",
    );
    expect(new OfficeEnvSettings(dir).relayConfigured()).toBe(true);
  });
});

describe("what this computer last did (one-step-update)", () => {
  it("starts empty, then remembers fingerprints only", async () => {
    const state = new FileCloudState(join(dir, "home"));
    expect(await state.read()).toEqual({});
    await state.write({ relay: "a-b", reporter: "c".repeat(64) });
    expect(await state.read()).toEqual({ relay: "a-b", reporter: "c".repeat(64) });
  });

  it("a file that holds the wrong kind of thing means start over too", async () => {
    writeFileSync(join(dir, "cloud-sync.json"), "[1]");
    expect(await new FileCloudState(dir).read()).toEqual({});
    writeFileSync(join(dir, "cloud-sync.json"), "null");
    expect(await new FileCloudState(dir).read()).toEqual({});
  });

  it("a damaged file means start over, not a crash", async () => {
    writeFileSync(join(dir, "cloud-sync.json"), "{not json");
    expect(await new FileCloudState(dir).read()).toEqual({});
  });
});

describe("the project folder's git state (one-step-update)", () => {
  const git = (cwd: string, ...args: string[]) =>
    execFileSync(
      "git",
      ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...args],
      {
        cwd,
        encoding: "utf8",
        // Throwaway repos must not pick up the machine's git config, such as a global commit-msg hook.
        env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" },
      },
    ).trim();

  /** A project folder cloned from a "GitHub" folder, with a relay and a core folder committed on main. */
  function project() {
    const remote = join(dir, "remote");
    mkdirSync(remote);
    git(remote, "init", "-q", "-b", "main");
    for (const path of ["apps/relay", "packages/core", "packages/hooks", "team", "scripts"])
      mkdirSync(join(remote, path), { recursive: true });
    writeFileSync(join(remote, "apps/relay/a.ts"), "1");
    writeFileSync(join(remote, "packages/core/b.ts"), "1");
    git(remote, "add", ".");
    git(remote, "commit", "-q", "-m", "first");
    const clone = join(dir, "clone");
    git(dir, "clone", "-q", remote, clone);
    return clone;
  }

  it("Clean main: ok, and the fingerprint changes only when relay or core files change", async () => {
    const clone = project();
    const repo = new GitRepo(clone);
    expect(await repo.checkClean()).toEqual({ ok: true });
    const before = await repo.relayFingerprint();
    writeFileSync(join(clone, "README.md"), "docs");
    git(clone, "add", ".");
    git(clone, "commit", "-q", "-m", "docs");
    expect(await repo.relayFingerprint()).toBe(before);
    writeFileSync(join(clone, "apps/relay/a.ts"), "2");
    git(clone, "commit", "-qam", "relay");
    expect(await repo.relayFingerprint()).not.toBe(before);
  });

  it("The separate clean copy (not on a branch, level with GitHub's main): ok", async () => {
    const clone = project();
    git(clone, "checkout", "-q", "--detach", "origin/main");
    expect(await new GitRepo(clone).checkClean()).toEqual({ ok: true });
  });

  it("Not on a branch and not level with GitHub's main: not ok", async () => {
    const clone = project();
    writeFileSync(join(clone, "apps/relay/a.ts"), "2");
    git(clone, "commit", "-qam", "local only");
    git(clone, "checkout", "-q", "--detach");
    expect((await new GitRepo(clone).checkClean()).ok).toBe(false);
  });

  it("On another branch: not ok, and says which", async () => {
    const clone = project();
    git(clone, "checkout", "-q", "-b", "fix/x");
    const answer = await new GitRepo(clone).checkClean();
    expect(answer).toEqual({ ok: false, why: "this folder is on the branch fix/x, not main" });
  });

  it("Ahead of GitHub's main: not ok", async () => {
    const clone = project();
    writeFileSync(join(clone, "apps/relay/a.ts"), "2");
    git(clone, "commit", "-qam", "local only");
    expect((await new GitRepo(clone).checkClean()).ok).toBe(false);
  });

  it("Unsaved change in the relay files: not ok", async () => {
    const clone = project();
    writeFileSync(join(clone, "apps/relay/a.ts"), "edited");
    const answer = await new GitRepo(clone).checkClean();
    expect(answer.ok).toBe(false);
  });

  it("Not a git folder: not ok instead of a crash", async () => {
    expect((await new GitRepo(dir).checkClean()).ok).toBe(false);
  });
});

describe("the publish script's answer (one-step-update)", () => {
  it("reads the checksum and the line", () => {
    expect(parsePublished('{"hash":"abc","line":"curl x"}\n')).toEqual({ hash: "abc", line: "curl x" });
  });
  it("refuses an answer it does not understand", () => {
    expect(() => parsePublished('{"hash":1}')).toThrow("not understood");
    expect(() => parsePublished("null")).toThrow("not understood");
  });
});
