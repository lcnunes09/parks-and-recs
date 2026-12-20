import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { realSessionLog } from "./session-log-role.ts";

let home: string;
beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "session-log-"));
  mkdirSync(join(home, ".claude", "projects", "p"), { recursive: true });
});
afterEach(() => {
  rmSync(home, { recursive: true, force: true });
});

it("reads the first message from the log the payload names", () => {
  const path = join(home, ".claude", "projects", "p", "s.jsonl");
  writeFileSync(path, `${JSON.stringify({ type: "user", message: { content: "Role: Builder" } })}\n`);
  const log = realSessionLog(join(home, ".claude", "parks-and-recs"), home);
  expect(log.firstMessage({ transcript_path: path })).toBe("Role: Builder");
  expect(log.firstMessage({})).toBeUndefined();
});

it("remembers per session that the look is done", () => {
  const log = realSessionLog(join(home, ".claude", "parks-and-recs"), home);
  expect(log.isRead("abc")).toBe(false);
  log.markRead("abc");
  expect(log.isRead("abc")).toBe(true);
  expect(log.isRead("other")).toBe(false);
});
