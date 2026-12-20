import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SCRIPT = fileURLToPath(new URL("../../../../scripts/move-office-env.sh", import.meta.url));
const SECRET = "OFFICE_TOKEN=super-secret-value-123\n";

function setup(options: { stray?: boolean; real?: string }) {
  const root = mkdtempSync(join(tmpdir(), "parks-move-"));
  const project = join(root, "project");
  const home = join(root, "home");
  mkdirSync(project, { recursive: true });
  mkdirSync(home, { recursive: true });
  if (options.stray === true) writeFileSync(join(project, "office.env"), SECRET, { mode: 0o644 });
  const real = join(home, ".parks-and-recs", "office.env");
  if (options.real !== undefined) {
    mkdirSync(join(home, ".parks-and-recs"), { recursive: true });
    writeFileSync(real, options.real);
  }
  const run = spawnSync("sh", [SCRIPT, project], {
    env: { HOME: home, PATH: "/usr/bin:/bin" },
    encoding: "utf8",
  });
  return { run, stray: join(project, "office.env"), real };
}

describe("scripts/move-office-env.sh", () => {
  it("moves the file to the office folder, private to you, and never prints a value", () => {
    const { run, stray, real } = setup({ stray: true });
    expect(run.status).toBe(0);
    expect(existsSync(stray)).toBe(false);
    expect(readFileSync(real, "utf8")).toBe(SECRET);
    expect(statSync(real).mode & 0o777).toBe(0o600);
    expect(run.stdout + run.stderr).not.toContain("super-secret-value");
  });

  it("never overwrites a file that is already in place, and leaves both alone", () => {
    const { run, stray, real } = setup({ stray: true, real: "OFFICE_TOKEN=existing\n" });
    expect(run.status).toBe(1);
    expect(readFileSync(real, "utf8")).toBe("OFFICE_TOKEN=existing\n");
    expect(readFileSync(stray, "utf8")).toBe(SECRET);
    expect(run.stdout + run.stderr).not.toContain("super-secret-value");
  });

  it("has nothing to do when the project has no office.env", () => {
    const { run } = setup({});
    expect(run.status).toBe(0);
    expect(run.stdout).toContain("Nothing to move");
  });
});
