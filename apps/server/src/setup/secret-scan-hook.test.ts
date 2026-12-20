import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SCRIPT = fileURLToPath(new URL("../../../../scripts/scan-staged-secrets.sh", import.meta.url));

interface Scenario {
  /** Where gitleaks is: on PATH, only in ~/.local/bin (where the setup puts it), or nowhere. */
  readonly gitleaks: "path" | "local-bin" | "none";
  /** gitleaks found a secret (it exits 1). */
  readonly finds?: boolean;
}

/** Runs the commit check's secret scan with a pretend gitleaks that logs how it was called. */
function runScan(scenario: Scenario) {
  const root = mkdtempSync(join(tmpdir(), "parks-scan-"));
  const home = join(root, "home");
  const bin = join(root, "bin");
  const log = join(root, "log");
  const where = scenario.gitleaks === "path" ? bin : join(home, ".local", "bin");
  for (const dir of [home, bin, where]) mkdirSync(dir, { recursive: true });
  writeFileSync(log, "");
  if (scenario.gitleaks !== "none") {
    const fake = join(where, "gitleaks");
    writeFileSync(
      fake,
      `#!/bin/sh\necho "gitleaks $*" >> "${log}"\nexit ${scenario.finds === true ? 1 : 0}\n`,
    );
    chmodSync(fake, 0o755);
  }
  const result = spawnSync("sh", [SCRIPT], {
    env: { HOME: home, PATH: `${bin}:/usr/bin:/bin` },
    encoding: "utf8",
  });
  return { ...result, calls: readFileSync(log, "utf8") };
}

describe("scripts/scan-staged-secrets.sh (the commit check's secret scan)", () => {
  it("scans the staged changes with gitleaks from PATH, hiding any secret it prints", () => {
    const run = runScan({ gitleaks: "path" });
    expect(run.status).toBe(0);
    expect(run.calls).toBe("gitleaks git --staged --redact --no-banner\n");
  });

  it("finds the gitleaks the setup put in ~/.local/bin, even when that folder is not on PATH", () => {
    const run = runScan({ gitleaks: "local-bin" });
    expect(run.status).toBe(0);
    expect(run.calls).toContain("gitleaks git --staged");
  });

  it("stops the commit when gitleaks finds a secret", () => {
    expect(runScan({ gitleaks: "path", finds: true }).status).toBe(1);
  });

  it("without gitleaks: lets the commit through and says how to install it", () => {
    const run = runScan({ gitleaks: "none" });
    expect(run.status).toBe(0);
    expect(run.stdout).toContain("gitleaks not installed");
    expect(run.stdout).toContain("bash scripts/setup.sh");
  });
});

/** A throwaway git project with `files` created; `staged` of them are added to the next commit. */
function projectWith(files: readonly string[], staged: readonly string[]) {
  const dir = mkdtempSync(join(tmpdir(), "parks-stray-"));
  const git = (...args: string[]) => spawnSync("git", args, { cwd: dir, encoding: "utf8" });
  git("init", "-q");
  for (const name of files) writeFileSync(join(dir, name), "OFFICE_TOKEN=not-a-real-key\n");
  if (staged.length > 0) git("add", "-f", ...staged);
  const bin = join(dir, "..", "bin-" + String(Date.now()) + String(Math.random()).slice(2, 6));
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(bin, "gitleaks"), "#!/bin/sh\nexit 0\n");
  chmodSync(join(bin, "gitleaks"), 0o755);
  return spawnSync("sh", [SCRIPT], {
    cwd: dir,
    env: { HOME: dir, PATH: `${bin}:/usr/bin:/bin` },
    encoding: "utf8",
  });
}

describe("scripts/scan-staged-secrets.sh and key files inside the project", () => {
  it("stops a commit that includes office.env, and says where the real file goes", () => {
    const run = projectWith(["office.env"], ["office.env"]);
    expect(run.status).toBe(1);
    expect(run.stderr).toContain("~/.parks-and-recs/office.env");
    expect(run.stderr).toContain("sh scripts/move-office-env.sh");
    expect(run.stderr).not.toContain("not-a-real-key");
  });

  it("stops other key files too, but not the example", () => {
    expect(projectWith(["prod.env"], ["prod.env"]).status).toBe(1);
    expect(projectWith(["local.env.example"], ["local.env.example"]).status).toBe(0);
    expect(projectWith([".env.example"], [".env.example"]).status).toBe(0);
  });

  it("warns, but lets the commit through, when an office.env sits unstaged in the project", () => {
    const run = projectWith(["office.env"], []);
    expect(run.status).toBe(0);
    expect(run.stderr).toContain("office.env");
    expect(run.stderr).toContain("sh scripts/move-office-env.sh");
  });

  it("is quiet when the project has no key file", () => {
    const run = projectWith([], []);
    expect(run.status).toBe(0);
    expect(run.stderr).toBe("");
  });
});
