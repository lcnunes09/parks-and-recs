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

  it("hands the thread only the environment names a scan reads (no token is visible inside it)", async () => {
    process.env.OFFICE_TOKEN = "SECRET-TOKEN";
    try {
      const keys = (await scanInWorker(
        {
          home: "/",
          env: { CLAUDE_CONFIG_DIR: "/x", WSL_DISTRO_NAME: "Ubuntu", OFFICE_TOKEN: "SECRET-TOKEN" },
          now: 0,
          reportedProjects: [],
        },
        5_000,
        new URL("./env-keys-worker.fixture.ts", import.meta.url),
      )) as unknown as { keys: string[] };
      expect(keys.keys).not.toContain("OFFICE_TOKEN");
      expect(keys.keys.sort()).toEqual(["CLAUDE_CONFIG_DIR", "WSL_DISTRO_NAME"]);
    } finally {
      delete process.env.OFFICE_TOKEN;
    }
  });

  it("fails when the thread throws", async () => {
    await expect(
      scanInWorker(
        { home: "/", env: {}, now: 0, reportedProjects: [] },
        5_000,
        new URL("./throwing-scan-worker.fixture.ts", import.meta.url),
      ),
    ).rejects.toThrow(/worker broke/);
  });

  it("fails when the thread ends without an answer", async () => {
    await expect(
      scanInWorker(
        { home: "/", env: {}, now: 0, reportedProjects: [] },
        5_000,
        new URL("./silent-scan-worker.fixture.ts", import.meta.url),
      ),
    ).rejects.toThrow(/without an answer/);
  });

  it("stops the thread when the office stops", async () => {
    const stop = new AbortController();
    const running = scanInWorker(
      { home: "/", env: {}, now: 0, reportedProjects: [] },
      60_000,
      new URL("./hung-scan-worker.fixture.ts", import.meta.url),
      stop.signal,
    );
    stop.abort();
    await expect(running).rejects.toThrow(/office stopped/);
  });

  it("gives up on a thread that never answers", async () => {
    const hung = new URL("./hung-scan-worker.fixture.ts", import.meta.url);
    await expect(
      scanInWorker({ home: "/", env: {}, now: 0, reportedProjects: [] }, 50, hung),
    ).rejects.toThrow(/took too long/);
  });
});
