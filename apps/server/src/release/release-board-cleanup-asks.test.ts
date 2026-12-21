import Database from "better-sqlite3";
import { beforeEach, describe, expect, it } from "vitest";
import { SqliteAskBook } from "./ask-book.ts";
import type { ReleaseEntry } from "./release-desk.ts";
import { ReleaseAsks, type RelayAsk } from "./release-asks.ts";

const NOW = Date.parse("2026-12-20T12:00:00Z");
const HOUR = 60 * 60 * 1_000;

const row = (id: string, request: Record<string, unknown> = {}): RelayAsk => ({
  seq: 1,
  id,
  status: "waiting",
  at: NOW - HOUR,
  request: { repo: "o/project", sessionId: "s-1", role: "release keeper", ...request },
});

let book: SqliteAskBook;
let out: Set<string>;
let known: boolean;
let opened: string[];
let answers: { id: string; status: string }[];
let asks: ReleaseAsks;

beforeEach(() => {
  book = SqliteAskBook.open(new Database(":memory:"));
  out = new Set();
  known = true;
  opened = [];
  answers = [];
  asks = new ReleaseAsks({
    book,
    now: () => NOW,
    connected: () => true,
    thread: () =>
      known ? { project: "project", role: "release-keeper", lastEventAt: NOW - HOUR } : undefined,
    openCard: () => undefined,
    cardExists: () => false,
    open: (request) => {
      opened.push(request.version ?? "");
      return Promise.resolve({ id: "e1", state: "ready" } as ReleaseEntry);
    },
    answer: (id, status) => {
      answers.push({ id, status });
      return Promise.resolve();
    },
    settled: (repo, version) => out.has(`${repo} ${version}`),
  });
});

describe("a request for a settled version closes quietly", () => {
  it("opens no card, lists nothing, tells the asker it is already published and counts it as refused", async () => {
    out.add("o/project v1.0.0");
    await asks.take([row("a", { version: "v1.0.0" })]);
    expect(opened).toEqual([]);
    expect(asks.held()).toEqual([]);
    expect(answers).toEqual([{ id: "a", status: "already-published" }]);
    expect(asks.refusedToday()).toBe(1);
  });

  it("does the same for an unknown thread, so a stranger's old request never reaches the board", async () => {
    out.add("o/project v1.0.0");
    known = false;
    await asks.take([row("a", { version: "v1.0.0" })]);
    expect(asks.held()).toEqual([]);
    expect(answers).toEqual([{ id: "a", status: "already-published" }]);
  });

  it("still opens a card for a newer version and holds a stranger's newer request", async () => {
    await asks.take([row("a", { version: "v2.0.0" })]);
    expect(opened).toEqual(["v2.0.0"]);
    known = false;
    await asks.take([row("b", { version: "v2.1.0" })]);
    expect(asks.held().map((h) => h.id)).toEqual(["b"]);
  });

  it("a held request whose version becomes settled leaves by itself and is counted as refused", async () => {
    known = false;
    await asks.take([row("b", { version: "v2.1.0" })]);
    expect(asks.held()).toHaveLength(1);
    out.add("o/project v2.1.0");
    await asks.closeSettled();
    expect(asks.held()).toEqual([]);
    expect(answers.at(-1)).toEqual({ id: "b", status: "already-published" });
    expect(asks.refusedToday()).toBe(1);
  });

  it("leaves held requests for other versions alone, and requests with no version", async () => {
    known = false;
    await asks.take([row("b", { version: "v2.1.0" }), row("c", {})]);
    out.add("o/project v1.0.0");
    await asks.closeSettled();
    expect(asks.held().map((h) => h.id)).toEqual(["b", "c"]);
  });

  it("tells the asker of a settled card that the version is already published", async () => {
    await asks.take([row("a", { version: "v2.0.0" })]);
    answers.length = 0;
    await asks.entryChanged({
      id: "e1",
      repo: "o/project",
      version: "v2.0.0",
      state: "ready",
      settled: { at: NOW },
    } as ReleaseEntry);
    expect(answers).toEqual([{ id: "a", status: "already-published" }]);
  });
});

describe("without a way to tell whether a version is out", () => {
  it("closes nothing and opens the card as before", async () => {
    const plain = new ReleaseAsks({
      book,
      now: () => NOW,
      connected: () => true,
      thread: () => ({ project: "project", role: "release-keeper", lastEventAt: NOW - HOUR }),
      openCard: () => undefined,
      cardExists: () => false,
      open: () => Promise.resolve({ id: "e1", state: "ready" } as ReleaseEntry),
      answer: () => Promise.resolve(),
    });
    await plain.take([row("z", { version: "v0.0.1" })]);
    expect(await plain.closeSettled()).toBe(0);
    expect(book.seen("z")?.outcome).toBe("card-open");
  });
});
