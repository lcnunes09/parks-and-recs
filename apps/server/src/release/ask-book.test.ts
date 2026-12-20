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
      book.addHeld({
        id: `h${String(i)}`,
        request: request(`o/p${String(i)}`),
        at: i,
        reason: { code: "never-heard" },
        pickedUpAt: i,
      });

    const held = book.held();
    expect(held).toHaveLength(20);
    expect(held[0]?.id).toBe("h3");
    expect(book.droppedHeld()).toBe(2);
    book.removeHeld("h3");
    expect(book.held()).toHaveLength(19);
    expect(book.heldRow("h4")?.reason).toEqual({ code: "never-heard" });
  });

  it("says which requests the cap dropped, so their threads can be told", () => {
    const book = SqliteAskBook.open(new Database(":memory:"));
    const add = (i: number) =>
      book.addHeld({
        id: `h${String(i)}`,
        request: request(),
        at: i,
        reason: { code: "never-heard" },
        pickedUpAt: i,
      });
    for (let i = 1; i <= 20; i += 1) expect(add(i)).toEqual([]);
    expect(add(21)).toEqual(["h1"]);
    expect(add(22)).toEqual(["h2"]);
  });

  it("keeps a reason with the role the thread reported, and when the office picked the request up", () => {
    const book = SqliteAskBook.open(new Database(":memory:"));
    book.addHeld({
      id: "a",
      request: request(),
      at: 1,
      reason: { code: "role-differs", reported: "builder" },
      pickedUpAt: 99,
    });
    expect(book.heldRow("a")).toMatchObject({
      reason: { code: "role-differs", reported: "builder" },
      pickedUpAt: 99,
    });
  });

  it("lists the held requests asked before a time, for the day-old expiry", () => {
    const book = SqliteAskBook.open(new Database(":memory:"));
    for (const [id, at] of [
      ["old", 1],
      ["new", 10],
    ] as const)
      book.addHeld({ id, request: request(), at, reason: { code: "never-heard" }, pickedUpAt: at });
    expect(book.heldAskedBefore(5).map((row) => row.id)).toEqual(["old"]);
  });

  it("keeps whether a card's asker was recognised and when it was picked up, across a restart", () => {
    const db = new Database(":memory:");
    SqliteAskBook.open(db).markSeen({
      id: "a",
      outcome: "card-open",
      entryId: "e1",
      request: request(),
      at: 1,
      pickedUpAt: 7,
      recognised: false,
    });
    expect(SqliteAskBook.open(db).seen("a")).toMatchObject({ pickedUpAt: 7, recognised: false });
  });

  it("opens a book made before those columns existed", () => {
    const db = new Database(":memory:");
    db.exec(`CREATE TABLE release_ask_seen (id TEXT PRIMARY KEY, outcome TEXT NOT NULL, entry_id TEXT, request TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE TABLE release_ask_held (id TEXT PRIMARY KEY, request TEXT NOT NULL, at INTEGER NOT NULL, reason TEXT NOT NULL, n INTEGER NOT NULL);
      INSERT INTO release_ask_held VALUES ('x', '{"repo":"o/r","sessionId":"s","role":"release keeper"}', 3, 'the office has not heard from this thread', 1);`);
    const book = SqliteAskBook.open(db);
    expect(book.heldRow("x")).toMatchObject({ reason: { code: "never-heard" }, pickedUpAt: 3 });
  });

  it("counts refused requests since local midnight, and starts again the next day", () => {
    const book = SqliteAskBook.open(new Database(":memory:"));
    const lateYesterday = new Date(2026, 11, 19, 23, 59).getTime();
    const morning = new Date(2026, 11, 20, 0, 1).getTime();
    const noon = new Date(2026, 11, 20, 12, 0).getTime();
    book.addRefused(lateYesterday);
    book.addRefused(morning);
    book.addRefused(noon);
    expect(book.refusedToday(noon)).toBe(2);
    expect(book.refusedToday(new Date(2026, 11, 21, 8, 0).getTime())).toBe(0);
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
