import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AgentEvent } from "@parks-and-recs/core";
import { describe, expect, it, vi } from "vitest";
import { cloudSeenWriter, tapCloudSeen } from "./cloud-seen.ts";

const event = (extra: Partial<AgentEvent> = {}): AgentEvent => ({
  eventId: "e1",
  agentId: "generalist",
  sessionId: "s1",
  project: "parks-and-recs",
  type: "prompt_received",
  occurredAt: "2026-12-08T10:00:00Z",
  source: "claude_code_hook",
  runsIn: "cloud",
  ...extra,
});

describe("tapCloudSeen", () => {
  const at = new Date("2026-12-08T10:00:00Z");

  it("remembers a cloud note's build and passes the note on unchanged", () => {
    const record = vi.fn(() => "appended");
    const remember = vi.fn();
    const tapped = tapCloudSeen(record, remember, () => at);
    expect(tapped(event({ reporterBuild: 4 }))).toBe("appended");
    expect(record).toHaveBeenCalledTimes(1);
    expect(remember).toHaveBeenCalledWith(4, at.toISOString());
  });

  it("ignores notes with no build, and notes that are not from the cloud", () => {
    const remember = vi.fn();
    const tapped = tapCloudSeen(
      () => "x",
      remember,
      () => at,
    );
    tapped(event());
    tapped(event({ reporterBuild: 4, runsIn: "terminal" }));
    expect(remember).not.toHaveBeenCalled();
  });

  it("writes again only when the build changes or ten minutes passed", () => {
    const remember = vi.fn();
    let now = at.getTime();
    const tapped = tapCloudSeen(
      () => "x",
      remember,
      () => new Date(now),
    );
    tapped(event({ reporterBuild: 4 }));
    now += 60_000;
    tapped(event({ reporterBuild: 4 }));
    expect(remember).toHaveBeenCalledTimes(1);
    tapped(event({ reporterBuild: 5 }));
    expect(remember).toHaveBeenCalledTimes(2);
    now += 11 * 60_000;
    tapped(event({ reporterBuild: 5 }));
    expect(remember).toHaveBeenCalledTimes(3);
  });

  it("never lets a file that cannot be written stop a note being recorded", () => {
    const tapped = tapCloudSeen(
      () => "appended",
      () => {
        throw new Error("disk full");
      },
      () => at,
    );
    expect(tapped(event({ reporterBuild: 4 }))).toBe("appended");
  });
});

describe("cloudSeenWriter", () => {
  it("writes the newest build, when, and that the stable setup was seen, and nothing else", () => {
    const folder = mkdtempSync(join(tmpdir(), "seen-"));
    cloudSeenWriter(folder)(4, "2026-12-08T10:00:00.000Z");
    expect(JSON.parse(readFileSync(join(folder, "cloud-seen.json"), "utf8"))).toEqual({
      latestBuild: 4,
      at: "2026-12-08T10:00:00.000Z",
      stableConfirmed: true,
    });
  });
});
