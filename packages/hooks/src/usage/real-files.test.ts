import { mkdirSync, mkdtempSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { logRootsFrom, realUsageOptions } from "./real-files.ts";
import { readUsage } from "./read-usage.ts";

describe("reading a real log from disk", () => {
  it("counts a log under Claude Code's folder and keeps private notes", () => {
    const home = mkdtempSync(join(tmpdir(), "usage-"));
    const folder = join(home, ".claude", "projects", "-x");
    mkdirSync(folder, { recursive: true });
    const log = join(folder, "s1.jsonl");
    const line = JSON.stringify({
      type: "assistant",
      sessionId: "s1",
      message: { id: "m1", model: "claude-sonnet-5-5", usage: { input_tokens: 3, output_tokens: 4 } },
    });
    writeFileSync(log, `${line}\n`);
    const options = {
      ...realUsageOptions({ CLAUDE_CONFIG_DIR: join(home, ".claude") }, join(home, ".parks-and-recs")),
    };
    expect(readUsage({ path: log, sessionId: "s1", part: "main", main: true }, options)).toEqual({
      models: { "claude-sonnet-5-5": { input: 3, cacheWrite: 0, cacheRead: 0, output: 4 } },
      latest: "claude-sonnet-5-5",
    });
    expect(statSync(join(home, ".parks-and-recs", "usage")).mode & 0o777).toBe(0o700);
  });

  it("finds no log folder when Claude Code has none yet", () => {
    expect(logRootsFrom({}, join(tmpdir(), "no-such-home-for-usage"))).toEqual([]);
  });
});
