import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readLogTitle, titleOfLog } from "./session-title.ts";

const entry = (value: object) => JSON.stringify(value);
const named = (title: string) => entry({ type: "custom-title", customTitle: title, sessionId: "s" });
const aiNamed = (title: string) => entry({ type: "ai-title", aiTitle: title, sessionId: "s" });

describe("titleOfLog: the name a session log records for its thread (show-real-thread-titles)", () => {
  it("reads the name the person or the app gave the thread", () => {
    expect(titleOfLog(`${named("Builder: Fix export")}\n`)).toBe("Builder: Fix export");
    expect(titleOfLog(`${aiNamed("Fix the export button")}\n`)).toBe("Fix the export button");
  });

  it("takes the newest name of a kind, and a name a person chose over one the app made up", () => {
    expect(titleOfLog([named("Old"), named("New")].join("\n"))).toBe("New");
    expect(titleOfLog([named("Mine"), aiNamed("Made up")].join("\n"))).toBe("Mine");
    expect(titleOfLog([aiNamed("First"), aiNamed("Second")].join("\n"))).toBe("Second");
  });

  it("ignores names that are not one plain line of at most 80 characters", () => {
    expect(titleOfLog(named("two\nlines"))).toBeUndefined();
    expect(titleOfLog(named("x".repeat(81)))).toBeUndefined();
    expect(titleOfLog(named("   "))).toBeUndefined();
    expect(titleOfLog(entry({ type: "custom-title", customTitle: 5 }))).toBeUndefined();
  });

  it("ignores everything else in the log, and a last line that was cut off", () => {
    const log = [
      entry({ type: "user", message: { role: "user", content: "secret hunter2" } }),
      "not json",
      named("Real"),
      '{"type":"custom-title","customTi',
    ].join("\n");
    expect(titleOfLog(log)).toBe("Real");
    expect(titleOfLog("")).toBeUndefined();
  });
});

describe("readLogTitle: only the session's own log, only its start and its end", () => {
  let home: string;
  beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), "session-title-"));
    mkdirSync(join(home, ".claude", "projects", "p"), { recursive: true });
  });
  afterEach(() => {
    rmSync(home, { recursive: true, force: true });
  });
  const log = (name: string, text: string) => {
    const path = join(home, ".claude", "projects", "p", name);
    writeFileSync(path, text);
    return path;
  };

  it("finds a name near the start of a log", () => {
    expect(readLogTitle(log("a.jsonl", `${named("Early")}\n`), home)).toBe("Early");
  });

  it("finds a name written at the very end of a log far larger than what is read", () => {
    const filler = `${entry({ type: "user", message: { content: "y".repeat(1_000_000) } })}\n`;
    expect(readLogTitle(log("b.jsonl", `${filler}${named("Late")}\n`), home)).toBe("Late");
  });

  it("prefers the newest name when the start and the end both hold one", () => {
    const filler = `${entry({ type: "user", message: { content: "y".repeat(1_000_000) } })}\n`;
    expect(readLogTitle(log("c.jsonl", `${named("Old")}\n${filler}${named("New")}\n`), home)).toBe("New");
  });

  it("refuses a path outside the Claude folder, a path that is not a log, and a missing file", () => {
    const outside = join(home, "other.jsonl");
    writeFileSync(outside, `${named("Nope")}\n`);
    expect(readLogTitle(outside, home)).toBeUndefined();
    expect(readLogTitle(log("d.txt", named("Nope")), home)).toBeUndefined();
    expect(readLogTitle(join(home, ".claude", "projects", "p", "none.jsonl"), home)).toBeUndefined();
    expect(readLogTitle(undefined, home)).toBeUndefined();
  });
});
