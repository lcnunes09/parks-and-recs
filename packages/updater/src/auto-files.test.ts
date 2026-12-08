import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CloudSeenFile, ClonePath, FileAutoState, FileHistory, StatusFile } from "./auto-files.ts";
import type { HistoryEntry } from "./auto-update.ts";
import { updateStatus, type UpdateFacts } from "./update-status.ts";

const folder = () => mkdtempSync(join(tmpdir(), "auto-files-"));
const NOW = Date.parse("2026-12-08T10:00:00Z");

describe("FileAutoState", () => {
  it("is off and empty until you turn it on", async () => {
    expect(await new FileAutoState(folder()).read()).toEqual({ on: false, failures: {} });
  });

  it("remembers what was written", async () => {
    const files = new FileAutoState(folder());
    const state = {
      on: true,
      restartWaitingSince: "2026-12-08T09:00:00.000Z",
      failures: { release: { count: 2, nextAt: "2026-12-08T10:05:00.000Z" } },
    };
    await files.write(state);
    expect(await files.read()).toEqual(state);
  });

  it("starts over from a damaged or odd file, and never trusts a value that is not the right shape", async () => {
    const dir = folder();
    writeFileSync(join(dir, "auto-update.json"), "{ not json");
    expect(await new FileAutoState(dir).read()).toEqual({ on: false, failures: {} });
    writeFileSync(
      join(dir, "auto-update.json"),
      JSON.stringify({
        on: "yes",
        failures: { release: { count: -1 }, nonsense: { count: 5 } },
        restartWaitingSince: 7,
      }),
    );
    expect(await new FileAutoState(dir).read()).toEqual({ on: false, failures: {} });
  });
});

describe("FileHistory", () => {
  const entry = (at: string): HistoryEntry => ({ at, what: "release", computer: "Home-PC", result: "done" });

  it("keeps entries newest first and drops those older than 30 days when writing", async () => {
    const history = new FileHistory(folder(), () => NOW);
    await history.append(entry("2026-10-01T00:00:00.000Z"));
    await history.append(entry("2026-12-07T00:00:00.000Z"));
    await history.append(entry("2026-12-08T00:00:00.000Z"));
    expect((await history.read()).map((e) => e.at)).toEqual([
      "2026-12-08T00:00:00.000Z",
      "2026-12-07T00:00:00.000Z",
    ]);
  });

  it("reads nothing from a damaged file", async () => {
    const dir = folder();
    writeFileSync(join(dir, "update-history.json"), "oops");
    expect(await new FileHistory(dir, () => NOW).read()).toEqual([]);
  });
});

describe("the other small files", () => {
  it("StatusFile writes the status as plain JSON for the office to show", async () => {
    const dir = folder();
    const facts = {
      checkedAt: "2026-12-08T10:00:00.000Z",
      checkFailed: false,
      updating: false,
      autoOn: false,
      relayConfigured: false,
      codeBehind: 0,
      releaseBehind: false,
      unreleased: 0,
      relayBehind: undefined,
      reporterBehind: undefined,
      cloudReporter: "none",
      stableSetupConfirmed: false,
      cloudflareSignedIn: undefined,
      clone: { ok: true },
      otherComputers: [],
    } as const satisfies UpdateFacts;
    await new StatusFile(dir).write(updateStatus(facts));
    expect(JSON.parse(readFileSync(join(dir, "update-status.json"), "utf8"))).toMatchObject({
      state: "up_to_date",
    });
  });

  it("ClonePath remembers the project folder", async () => {
    const files = new ClonePath(folder());
    expect(await files.read()).toBeUndefined();
    await files.save("/home/me/dev/parks-and-recs");
    expect(await files.read()).toBe("/home/me/dev/parks-and-recs");
  });

  it("CloudSeenFile keeps the newest build and that the stable setup was seen", async () => {
    const files = new CloudSeenFile(folder());
    expect(await files.read()).toEqual({ stableConfirmed: false });
    await files.record(4, "2026-12-08T09:00:00.000Z");
    expect(await files.read()).toEqual({
      stableConfirmed: true,
      latestBuild: 4,
      at: "2026-12-08T09:00:00.000Z",
    });
  });
});
