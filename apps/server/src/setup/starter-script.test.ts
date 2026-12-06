import { spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SCRIPT = fileURLToPath(new URL("../../../../scripts/setup.sh", import.meta.url));
const LOCK = '{"name":"parks-and-recs","lockfileVersion":3}\n';

interface Scenario {
  readonly os?: "Linux" | "Darwin";
  /** Node's version before setup, or undefined for no Node. */
  readonly node?: string;
  readonly cloned?: boolean;
  readonly librariesInstalled?: boolean;
  readonly signedIn?: boolean;
  readonly input?: string;
}

/**
 * Runs scripts/setup.sh in a temporary home with pretend git, gh, node, npx, brew, sudo, apt-get and curl first
 * on PATH. Each pretend command writes what it was asked to a log; nothing touches the network or this computer.
 */
function runStarter(scenario: Scenario = {}) {
  const root = mkdtempSync(join(tmpdir(), "parks-starter-"));
  const home = join(root, "home");
  const bin = join(root, "bin");
  const log = join(root, "log");
  const state = join(root, "state");
  const project = join(home, "dev", "parks-and-recs");
  for (const dir of [home, bin, state]) mkdirSync(dir, { recursive: true });
  writeFileSync(log, "");
  if (scenario.node !== undefined) writeFileSync(join(state, "node-version"), scenario.node);
  if (scenario.signedIn !== false) writeFileSync(join(state, "signed-in"), "");
  if (scenario.cloned === true) {
    mkdirSync(join(project, ".git"), { recursive: true });
    mkdirSync(join(project, "node_modules"), { recursive: true });
    writeFileSync(join(project, "package-lock.json"), LOCK);
    if (scenario.librariesInstalled === true)
      writeFileSync(join(project, "node_modules", ".parks-setup-lock"), LOCK);
  }

  const stub = (name: string, body: string) => {
    const path = join(bin, name);
    writeFileSync(path, `#!/bin/bash\necho "${name} $*" >> "${log}"\n${body}\n`);
    chmodSync(path, 0o755);
  };
  stub("uname", `echo ${scenario.os ?? "Linux"}`);
  stub("git", 'case "$1" in --version) echo "git version 2";; esac');
  stub(
    "gh",
    `case "$1 $2" in
      "--version "*) echo "gh 2";;
      "auth status") [ -f "${state}/signed-in" ];;
      "auth login") touch "${state}/signed-in";;
      "repo clone") mkdir -p "$4/.git" "$4/node_modules"; printf '%s' '${LOCK}' > "$4/package-lock.json";;
    esac`,
  );
  stub(
    "node",
    `if [ "$1" = --version ]; then [ -f "${state}/node-version" ] || exit 127; cat "${state}/node-version"; exit 0; fi
     echo "PARKS_SETUP_STARTER<<" >> "${log}"; printf '%s' "$PARKS_SETUP_STARTER" >> "${log}"; echo ">>" >> "${log}"`,
  );
  stub("npx", "");
  stub("brew", `[ "$1" = install ] && echo v22.22.2 > "${state}/node-version"; true`);
  stub("apt-get", `[ "$3" = nodejs ] && echo v22.22.2 > "${state}/node-version"; true`);
  stub("sudo", '[ "$1" = -E ] && shift; "$@"');
  stub("curl", "echo true");

  // A copy outside any clone of the project, as when it is fetched with `gh api` on a new computer.
  const script = join(root, "setup.sh");
  copyFileSync(SCRIPT, script);
  const result = spawnSync("bash", [script], {
    env: { HOME: home, PATH: `${bin}:/usr/bin:/bin` },
    input: scenario.input ?? "",
    encoding: "utf8",
  });
  const commands = readFileSync(log, "utf8");
  return {
    ...result,
    commands,
    project,
    report: /PARKS_SETUP_STARTER<<\n([\s\S]*)>>/.exec(commands)?.[1] ?? "",
  };
}

describe("scripts/setup.sh (the starter)", () => {
  it("on a new Ubuntu: signs in, clones, installs Node 22 after a yes, installs libraries with the pinned npm", () => {
    const run = runStarter({ node: "v20.11.0", signedIn: false, input: "y\n" });

    expect(run.status).toBe(0);
    expect(run.commands).toContain("gh auth login");
    expect(run.commands).toContain(`gh repo clone lcnunes09/parks-and-recs ${run.project}`);
    expect(run.commands).toContain("sudo apt-get install -y nodejs");
    expect(run.commands).toContain("npx -y npm@12.2.3 ci");
    expect(run.commands).toContain(`node ${run.project}/apps/server/src/setup/cli.ts`);
    expect(run.report).toContain("done|Project|");
    expect(run.report).toContain("done|Node|v22.22.2");
    expect(existsSync(join(run.project, "node_modules", ".parks-setup-lock"))).toBe(true);
  });

  it("on a set-up computer: pulls instead of cloning, and skips Node and libraries", () => {
    const run = runStarter({ node: "v22.22.2", cloned: true, librariesInstalled: true });

    expect(run.status).toBe(0);
    expect(run.commands).toContain(`git -C ${run.project} pull --ff-only --quiet`);
    expect(run.commands).not.toContain("gh repo clone");
    expect(run.commands).not.toContain("gh auth login");
    expect(run.commands).not.toContain("npx");
    expect(run.commands).not.toContain("apt-get");
    expect(run.report).toContain("already|Node|v22.22.2");
    expect(run.report).toContain("already|Project libraries|");
  });

  it("accepts a newer Node, and refuses an older 22", () => {
    expect(runStarter({ node: "v24.1.0", cloned: true, librariesInstalled: true }).report).toContain(
      "already|Node|v24.1.0",
    );
    const old = runStarter({ node: "v22.11.0", cloned: true, librariesInstalled: true, input: "n\n" });
    expect(old.status).toBe(1);
    expect(old.stderr).toContain("Node 22 is needed");
    expect(old.commands).not.toContain("sudo");
  });

  it("on a Mac: installs Node 22 with Homebrew", () => {
    const run = runStarter({ os: "Darwin", cloned: true, librariesInstalled: true });

    expect(run.commands).toContain("brew install node@22");
    expect(run.commands).toContain("brew link --overwrite --force node@22");
    expect(run.report).toContain("done|Node|v22.22.2");
  });

  it("stops on a system that is not a Mac or Linux", () => {
    const run = runStarter({ os: "Windows" as "Linux" });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain("docs/windows-wsl.md");
  });
});
