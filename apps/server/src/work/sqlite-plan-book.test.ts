import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";
import { SqlitePlanBook } from "./sqlite-plan-book.ts";

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function tempPath(): string {
  const dir = mkdtempSync(join(tmpdir(), "office-plan-"));
  dirs.push(dir);
  return join(dir, "office.db");
}

const reading = (percent: number, at: string) => ({
  fiveHour: { usedPercent: percent, resetsAt: 1_800_000_000 },
  at,
});

describe("SqlitePlanBook (the last plan meter reading)", () => {
  it("has no reading at first", () => {
    const book = SqlitePlanBook.open(":memory:");
    expect(book.latest()).toBeUndefined();
    book.close();
  });

  it("keeps only the latest reading", () => {
    const book = SqlitePlanBook.open(":memory:");
    book.save(reading(10, "2026-12-07T15:00:00.000Z"));
    book.save(reading(42, "2026-12-07T15:10:00.000Z"));
    expect(book.latest()).toEqual(reading(42, "2026-12-07T15:10:00.000Z"));
    book.close();
  });

  it("remembers it across a restart", () => {
    const path = tempPath();
    const first = SqlitePlanBook.open(path);
    first.save(reading(42, "2026-12-07T15:10:00.000Z"));
    first.close();
    const again = SqlitePlanBook.open(path);
    expect(again.latest()).toEqual(reading(42, "2026-12-07T15:10:00.000Z"));
    again.close();
  });

  it("treats a damaged row as no reading", () => {
    const path = tempPath();
    SqlitePlanBook.open(path).close();
    const db = new Database(path);
    db.prepare("INSERT INTO plan_reading (id, reading) VALUES (1, '{broken')").run();
    db.close();
    const book = SqlitePlanBook.open(path);
    expect(book.latest()).toBeUndefined();
    book.close();
  });
});
