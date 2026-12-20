import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";
import { SqliteAskBook } from "./ask-book.ts";

const request = (repo = "o/r") => ({ repo, sessionId: "s-1", role: "release keeper" });

describe("the release ask book (what the office has seen, so a restart opens nothing twice)", () => {
  it("remembers a request it has seen, with what became of it, and finds it by its card", () => {
    const book = SqliteAskBook.open(new Database(":memory:"));
    book.markSeen({ id: "a", outcome: "card-open", entryId: "e1", request: request(), at: 5 });
    book.setOutcome("a", "released");

    expect(book.seen("a")).toMatchObject({ outcome: "released", entryId: "e1", request: request() });
    expect(book.seenByEntry("e1")?.id).toBe("a");
    expect(book.seen("b")).toBeUndefined();
  });

  it("lists the requests whose card should be open", () => {
    const book = SqliteAskBook.open(new Database(":memory:"));
    book.markSeen({ id: "a", outcome: "card-open", entryId: "e1", request: request(), at: 1 });
    book.markSeen({ id: "b", outcome: "stopped", entryId: "e2", request: request("o/s"), at: 2 });
    book.markSeen({ id: "c", outcome: "released", entryId: "e3", request: request("o/t"), at: 3 });
    book.markSeen({ id: "d", outcome: "held", request: request("o/u"), at: 4 });

    expect(book.withCards().map((row) => row.id)).toEqual(["a", "b"]);
  });

  it("keeps the held list newest last, drops the oldest past twenty and counts what it dropped", () => {
    const book = SqliteAskBook.open(new Database(":memory:"));
    for (let i = 1; i <= 22; i += 1)
      book.addHeld({ id: `h${String(i)}`, request: request(`o/p${String(i)}`), at: i, reason: "unknown" });

    const held = book.held();
    expect(held).toHaveLength(20);
    expect(held[0]?.id).toBe("h3");
    expect(book.droppedHeld()).toBe(2);
    book.removeHeld("h3");
    expect(book.held()).toHaveLength(19);
    expect(book.heldRow("h4")?.reason).toBe("unknown");
  });

  it("remembers Not now for a version for a day", () => {
    const book = SqliteAskBook.open(new Database(":memory:"));
    book.rememberNotNow("o/r", "v1.0.0", 1_000);

    expect(book.notNowSince("o/r", "v1.0.0", 500)).toBe(true);
    expect(book.notNowSince("o/r", "v1.0.0", 1_500)).toBe(false);
    expect(book.notNowSince("o/r", "v1.0.1", 500)).toBe(false);
    expect(book.notNowSince("o/x", "v1.0.0", 500)).toBe(false);
  });

  it("keeps its place in the relay's list across a restart", () => {
    const db = new Database(":memory:");
    SqliteAskBook.open(db).setCursor(7);
    expect(SqliteAskBook.open(db).cursor()).toBe(7);
  });
});
