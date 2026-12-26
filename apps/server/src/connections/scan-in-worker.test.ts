import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { REAL_SCAN_FILES, scanComputer } from "./computer-scan.ts";
import { scanInWorker } from "./scan-in-worker.ts";

function homeWithOneProject(): string {
  const home = mkdtempSync(join(tmpdir(), "scan-"));
  const project = join(home, "dev", "hub-site");
  mkdirSync(project, { recursive: true });
  const folder = join(home, ".claude", "projects", project.replaceAll("/", "-"));
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(home, ".claude", "settings.json"), "{}");
  return home;
}

describe("scanInWorker", () => {
  it("finds the same answer as the scan run in place", async () => {
    const home = homeWithOneProject();
    const input = { home, env: {}, now: Date.now(), reportedProjects: [] };
    const inPlace = scanComputer({ ...input, files: REAL_SCAN_FILES });
    expect(inPlace.localProjects.length).toBeGreaterThan(0);
    expect(await scanInWorker(input)).toEqual(inPlace);
  });

  it("hands the thread only the environment names a scan reads", async () => {
    const home = homeWithOneProject();
    // A key in the environment must not be copied to the thread; the scan still answers.
    const scan = await scanInWorker({
      home,
      env: { CLAUDE_CONFIG_DIR: join(home, ".claude"), OFFICE_TOKEN: "SECRET" },
      now: Date.now(),
      reportedProjects: [],
    });
    expect(JSON.stringify(scan)).not.toContain("SECRET");
  });

  it("gives up on a thread that never answers", async () => {
    const hung = new URL("./hung-scan-worker.fixture.ts", import.meta.url);
    await expect(
      scanInWorker({ home: "/", env: {}, now: 0, reportedProjects: [] }, 50, hung),
    ).rejects.toThrow(/took too long/);
  });
});
