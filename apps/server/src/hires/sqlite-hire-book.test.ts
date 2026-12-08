import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { HireRecord } from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import { SqliteHireBook } from "./sqlite-hire-book.ts";

const path = () => join(mkdtempSync(join(tmpdir(), "hires-")), "office.db");
const record = (agentId: string, status: HireRecord["status"] = "hired"): HireRecord => ({
  agentId,
  status,
  name: "Wren",
  introduction: { agentId, runsOn: "cloud", signOff: [] },
  funBudget: false,
});

describe("SqliteHireBook", () => {
  it("keeps hires across a restart", () => {
    const file = path();
    const first = SqliteHireBook.open(file);
    first.save(record("a"));
    first.close();

    const second = SqliteHireBook.open(file);

    expect(second.load()).toEqual([record("a")]);
    second.close();
  });

  it("replaces a row with the same id and keeps retired rows (history and the old look)", () => {
    const book = SqliteHireBook.open(path());
    book.save(record("a"));
    book.save(record("a", "retired"));

    expect(book.load().map((r) => r.status)).toEqual(["retired"]);
    book.close();
  });

  it("skips a stored row that no longer reads as a hire, instead of failing", () => {
    const file = path();
    const book = SqliteHireBook.open(file);
    book.save(record("a"));
    book.corruptForTest("a");

    expect(book.load()).toEqual([]);
    book.close();
  });

  it("remembers how far it has read the relay's hired list", () => {
    const book = SqliteHireBook.open(path());
    expect(book.cursor()).toBe(0);
    book.setCursor(7);

    expect(book.cursor()).toBe(7);
    book.close();
  });
});
