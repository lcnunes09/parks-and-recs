import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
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
  /** PARKS_REPO as typed by the person: the GitHub project to set up from (a fork). */
  readonly repo?: string;
  /** What `uname -m` says: x86_64 on most PCs, aarch64 on ARM Linux, arm64 on newer Macs. */
  readonly cpu?: string;
  /** A gitleaks already on PATH, by the version it reports, or undefined for none. */
  readonly gitleaks?: string;
  /** Homebrew is installed (Mac only; default true). */
  readonly brew?: boolean;
  /** The published checksums file lists a wrong checksum for every download. */
  readonly tamperedChecksums?: boolean;
  /** An earlier setup already put gitleaks in ~/.local/bin. */
  readonly installedBefore?: boolean;
}

const GITLEAKS = "8.30.1";
const RELEASE_URL = `https://github.com/gitleaks/gitleaks/releases/download/v${GITLEAKS}`;
const SCANNER = "Secret scanner (gitleaks)";

/**
 * A pretend gitleaks release: one real .tar.gz per platform, each holding a tiny `gitleaks` script, and the
 * checksums file next to them, as on the real release page.
 */
function makeRelease(dir: string, tampered: boolean) {
  mkdirSync(dir, { recursive: true });
  const work = mkdtempSync(join(tmpdir(), "parks-gitleaks-"));
  writeFileSync(join(work, "gitleaks"), `#!/bin/sh\necho ${GITLEAKS}\n`);
  chmodSync(join(work, "gitleaks"), 0o755);
  const lines: string[] = [];
  for (const platform of ["linux_x64", "linux_arm64", "darwin_x64", "darwin_arm64"]) {
    const file = `gitleaks_${GITLEAKS}_${platform}.tar.gz`;
    spawnSync("tar", ["-czf", join(dir, file), "-C", work, "gitleaks"]);
    const sum = createHash("sha256")
      .update(readFileSync(join(dir, file)))
      .digest("hex");
    lines.push(`${tampered ? "0".repeat(64) : sum}  ${file}`);
  }
  writeFileSync(join(dir, `gitleaks_${GITLEAKS}_checksums.txt`), `${lines.join("\n")}\n`);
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
  makeRelease(join(root, "release"), scenario.tamperedChecksums === true);
  if (scenario.installedBefore === true) {
    mkdirSync(join(home, ".local", "bin"), { recursive: true });
    writeFileSync(join(home, ".local", "bin", "gitleaks"), `#!/bin/sh\necho ${GITLEAKS}\n`);
    chmodSync(join(home, ".local", "bin", "gitleaks"), 0o755);
  }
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
  stub(
    "uname",
    `if [ "$1" = -m ]; then echo ${scenario.cpu ?? "x86_64"}; else echo ${scenario.os ?? "Linux"}; fi`,
  );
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
  if (scenario.brew !== false)
    stub(
      "brew",
      `case "$2" in
        node@22) echo v22.22.2 > "${state}/node-version";;
        gitleaks) printf '#!/bin/sh\\necho ${GITLEAKS}\\n' > "${bin}/gitleaks"; chmod +x "${bin}/gitleaks";;
      esac; true`,
    );
  if (scenario.gitleaks !== undefined) stub("gitleaks", `echo ${scenario.gitleaks}`);
  stub("apt-get", `[ "$3" = nodejs ] && echo v22.22.2 > "${state}/node-version"; true`);
  stub("sudo", '[ "$1" = -E ] && shift; "$@"');
  // Downloads (`curl … -o FILE URL`) come from the pretend release; anything else prints a harmless script.
  stub(
    "curl",
    `out=""; url=""
     while [ $# -gt 0 ]; do case "$1" in -o) out="$2"; shift;; https://*) url="$1";; esac; shift; done
     if [ -z "$out" ]; then echo true; exit 0; fi
     case "$url" in ${RELEASE_URL}/*) cp "${root}/release/\${url##*/}" "$out";; *) exit 22;; esac`,
  );

  // A copy outside any clone of the project, as when it is fetched with `gh api` on a new computer.
  const script = join(root, "setup.sh");
  copyFileSync(SCRIPT, script);
  const result = spawnSync("bash", [script], {
    env: {
      HOME: home,
      PATH: `${bin}:/usr/bin:/bin`,
      ...(scenario.repo === undefined ? {} : { PARKS_REPO: scenario.repo }),
    },
    input: scenario.input ?? "",
    encoding: "utf8",
  });
  const commands = readFileSync(log, "utf8");
  return {
    ...result,
    commands,
    project,
    home,
    report: /PARKS_SETUP_STARTER<<\n([\s\S]*)>>/.exec(commands)?.[1] ?? "",
  };
}

describe("scripts/setup.sh (the starter)", () => {
  it("sets up from your own fork when PARKS_REPO names it", () => {
    const run = runStarter({ node: "v22.22.2", repo: "alex/my-office" });

    expect(run.commands).toContain(`gh repo clone alex/my-office ${run.project}`);
  });

  it("ignores a PARKS_REPO that is not owner/name and uses the original project", () => {
    const run = runStarter({ node: "v22.22.2", repo: "alex/my-office; touch /tmp/x" });

    expect(run.commands).toContain(`gh repo clone lcnunes09/parks-and-recs ${run.project}`);
    expect(run.commands).not.toContain("touch");
  });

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

describe("scripts/setup.sh: the secret scanner (gitleaks)", () => {
  const ready = { node: "v22.22.2", cloned: true, librariesInstalled: true } as const;
  const installed = (home: string) => join(home, ".local", "bin", "gitleaks");

  it("on Linux: downloads the pinned release for this CPU into ~/.local/bin, after checking its checksum", () => {
    const run = runStarter(ready);

    expect(run.status).toBe(0);
    expect(run.commands).toContain(`${RELEASE_URL}/gitleaks_${GITLEAKS}_linux_x64.tar.gz`);
    expect(run.commands).toContain(`${RELEASE_URL}/gitleaks_${GITLEAKS}_checksums.txt`);
    expect(spawnSync(installed(run.home), ["version"], { encoding: "utf8" }).stdout.trim()).toBe(GITLEAKS);
    expect(run.report).toContain(`done|${SCANNER}|${GITLEAKS}, checksum checked`);
    expect(run.commands).not.toContain("sudo");
  });

  it("picks the ARM download on an ARM computer", () => {
    const run = runStarter({ ...ready, cpu: "aarch64" });
    expect(run.commands).toContain(`gitleaks_${GITLEAKS}_linux_arm64.tar.gz`);
    expect(existsSync(installed(run.home))).toBe(true);
  });

  it("says how to put ~/.local/bin on PATH when it is not there yet", () => {
    const run = runStarter(ready);
    expect(run.report).toContain(`export PATH="$HOME/.local/bin:$PATH"`);
  });

  it("installs nothing when the checksum does not match, and carries on with the rest of the setup", () => {
    const run = runStarter({ ...ready, tamperedChecksums: true });

    expect(run.status).toBe(0);
    expect(existsSync(installed(run.home))).toBe(false);
    expect(run.report).toContain(`needs_you|${SCANNER}|`);
    expect(run.report).toContain("checksum did not match");
    expect(run.commands).toContain(`node ${run.project}/apps/server/src/setup/cli.ts`);
  });

  it("leaves a gitleaks 8 that is already there alone", () => {
    const run = runStarter({ ...ready, gitleaks: "8.24.0" });

    expect(run.commands).not.toContain(RELEASE_URL);
    expect(run.report).toContain(`already|${SCANNER}|8.24.0`);
  });

  it("does not replace a gitleaks of another major version, and says so", () => {
    const run = runStarter({ ...ready, gitleaks: "v7.6.1" });

    expect(run.commands).not.toContain(RELEASE_URL);
    expect(existsSync(installed(run.home))).toBe(false);
    expect(run.report).toContain(`needs_you|${SCANNER}|found 7.6.1`);
  });

  it("finds one it installed before in ~/.local/bin, even when that folder is not on PATH", () => {
    const run = runStarter({ ...ready, installedBefore: true });

    expect(run.commands).not.toContain(RELEASE_URL);
    expect(run.report).toContain(`already|${SCANNER}|${GITLEAKS}`);
  });

  it("on a Mac with Homebrew: brew install gitleaks", () => {
    const run = runStarter({ ...ready, os: "Darwin", cpu: "arm64" });

    expect(run.commands).toContain("brew install gitleaks");
    expect(run.commands).not.toContain(RELEASE_URL);
    expect(run.report).toContain(`done|${SCANNER}|`);
  });

  it("on a Mac without Homebrew: the same checked download, for the Mac's CPU", () => {
    const run = runStarter({ ...ready, os: "Darwin", cpu: "arm64", brew: false });

    expect(run.commands).toContain(`gitleaks_${GITLEAKS}_darwin_arm64.tar.gz`);
    expect(existsSync(installed(run.home))).toBe(true);
  });

  it("says plainly when there is no download for this CPU", () => {
    const run = runStarter({ ...ready, cpu: "riscv64" });

    expect(run.status).toBe(0);
    expect(run.report).toContain(`needs_you|${SCANNER}|not installed: no download for this CPU (riscv64)`);
  });
});
