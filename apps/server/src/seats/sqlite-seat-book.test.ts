import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { SqliteSeatBook } from "./sqlite-seat-book.ts";

const tempDirs: string[] = [];
afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function tempDbPath(): string {
  const dir = mkdtempSync(join(tmpdir(), "office-seats-"));
  tempDirs.push(dir);
  return join(dir, "office.db");
}

describe("SqliteSeatBook", () => {
  it("starts empty", () => {
    const book = SqliteSeatBook.open(":memory:");

    expect(book.load()).toEqual(new Map());
    book.close();
  });

  it("remembers seats across a restart, so desks never move after a reload", () => {
    const path = tempDbPath();
    const first = SqliteSeatBook.open(path);
    first.save(
      new Map([
        ["builder", 4],
        ["new-hire", 8],
      ]),
    );
    first.close();

    const second = SqliteSeatBook.open(path);

    expect(second.load()).toEqual(
      new Map([
        ["builder", 4],
        ["new-hire", 8],
      ]),
    );
    second.close();
  });

  it("replaces the whole seating plan, so a removed agent's desk is freed", () => {
    const book = SqliteSeatBook.open(":memory:");
    book.save(
      new Map([
        ["a-one", 8],
        ["a-two", 9],
      ]),
    );

    book.save(new Map([["a-one", 8]]));

    expect(book.load()).toEqual(new Map([["a-one", 8]]));
    book.close();
  });
});
