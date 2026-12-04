import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";
import { makeEvent } from "../test-support/events.ts";
import { SqliteEventLog } from "./sqlite-event-log.ts";

const RECEIVED = new Date("2026-12-04T17:00:00Z");
const openLogs: SqliteEventLog[] = [];
const tempDirs: string[] = [];

function openLog(path = ":memory:"): SqliteEventLog {
  const log = SqliteEventLog.open(path);
  openLogs.push(log);
  return log;
}

function tempDbPath(): string {
  const dir = mkdtempSync(join(tmpdir(), "office-log-"));
  tempDirs.push(dir);
  return join(dir, "office.db");
}

afterEach(() => {
  for (const log of openLogs.splice(0)) log.close();
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("SqliteEventLog", () => {
  it("records a new note and replays it", () => {
    const log = openLog();
    const event = makeEvent("session_started");

    expect(log.append(event, RECEIVED)).toBe("recorded");
    expect([...log.replay()]).toEqual([event]);
  });

  it("ignores a note it has already recorded, so history holds it once", () => {
    const log = openLog();
    const event = makeEvent("prompt_received");

    log.append(event, RECEIVED);
    expect(log.append(event, RECEIVED)).toBe("duplicate");
    expect([...log.replay()]).toHaveLength(1);
  });

  it("replays notes in the order they arrived, not the order they happened", () => {
    const log = openLog();
    const later = makeEvent("prompt_received", { at: Date.parse("2026-12-04T17:05:00Z") });
    const earlier = makeEvent("session_started", { at: Date.parse("2026-12-04T17:00:00Z") });

    log.append(later, RECEIVED);
    log.append(earlier, RECEIVED);
    expect([...log.replay()].map((e) => e.eventId)).toEqual([later.eventId, earlier.eventId]);
  });

  it("keeps its history after being closed and opened again", () => {
    const path = tempDbPath();
    const event = makeEvent("approval_requested");

    const first = SqliteEventLog.open(path);
    first.append(event, RECEIVED);
    first.close();

    expect([...openLog(path).replay()]).toEqual([event]);
  });

  it("reports that it is readable while open, and not after closing", () => {
    const log = SqliteEventLog.open(":memory:");
    expect(log.isReadable()).toBe(true);
    log.close();
    expect(log.isReadable()).toBe(false);
  });

  it("refuses to replay a damaged history instead of guessing", () => {
    const path = tempDbPath();
    const first = SqliteEventLog.open(path);
    first.append(makeEvent("prompt_received"), RECEIVED);
    first.close();
    const raw = new Database(path);
    raw.prepare("UPDATE events SET body = ?").run('{"not":"an event"}');
    raw.close();

    expect(() => [...openLog(path).replay()]).toThrow(/history is damaged at entry 1/);
  });
});
