import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { SqliteDeskBook } from "./sqlite-desk-book.ts";
import { SqliteSeatBook } from "./sqlite-seat-book.ts";

const tempDirs: string[] = [];
afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});
const tempDbPath = (): string => {
  const dir = mkdtempSync(join(tmpdir(), "office-desks-"));
  tempDirs.push(dir);
  return join(dir, "office.db");
};

describe("SqliteDeskBook", () => {
  it("starts empty", () => {
    const book = SqliteDeskBook.open(":memory:");
    expect(book.loadDesks()).toEqual(new Map());
    expect(book.loadBuilt()).toEqual([]);
    expect(book.loadOldSeats()).toEqual(new Map());
    book.close();
  });

  it("remembers desks and the built list, in order, across a restart", () => {
    const path = tempDbPath();
    const first = SqliteDeskBook.open(path);
    first.saveDesks(
      new Map([
        ["sam", "home:4"],
        ["nova", "pod:builder:0:1"],
      ]),
    );
    first.saveBuilt([
      { id: "street:builder", stamp: 20 },
      { id: "hires:0", stamp: 10 },
    ]);
    first.close();

    const second = SqliteDeskBook.open(path);
    expect(second.loadDesks()).toEqual(
      new Map([
        ["sam", "home:4"],
        ["nova", "pod:builder:0:1"],
      ]),
    );
    expect(second.loadBuilt()).toEqual([
      { id: "hires:0", stamp: 10 },
      { id: "street:builder", stamp: 20 },
    ]);
    second.close();
  });

  it("reads the old numbered seats from the same file and leaves them in place for a rollback", () => {
    const path = tempDbPath();
    const old = SqliteSeatBook.open(path);
    old.save(
      new Map([
        ["builder", 4],
        ["hire-a", 8],
      ]),
    );
    old.close();

    const book = SqliteDeskBook.open(path);
    expect(book.loadOldSeats()).toEqual(
      new Map([
        ["builder", 4],
        ["hire-a", 8],
      ]),
    );
    book.saveDesks(new Map([["builder", "home:4"]]));
    expect(book.loadOldSeats()).toEqual(
      new Map([
        ["builder", 4],
        ["hire-a", 8],
      ]),
    );
    book.close();
  });

  it("replaces the desks in one go, so a freed desk is freed", () => {
    const book = SqliteDeskBook.open(":memory:");
    book.saveDesks(
      new Map([
        ["a", "home:0"],
        ["b", "home:1"],
      ]),
    );
    book.saveDesks(new Map([["a", "home:0"]]));
    expect(book.loadDesks()).toEqual(new Map([["a", "home:0"]]));
    book.close();
  });
});
