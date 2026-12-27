import Database from "better-sqlite3";
import { beforeEach, describe, expect, it } from "vitest";
import { SqliteAskBook } from "./ask-book.ts";
import type { ConnectState } from "./connect-flow.ts";
import { connectionPieces, type MissingPiece, type ProjectReads } from "./connection-pieces.ts";
import { ReleaseAsks, type RelayAsk } from "./release-asks.ts";
import type { ReleaseEntry } from "./release-desk.ts";

const NOW = Date.parse("2026-12-26T12:00:00Z");
const HOUR = 60 * 60 * 1_000;
const GOOD: ProjectReads = { installed: true, requiresPullRequest: true, appCanBypass: false };

const row = (id: string, at = NOW - HOUR): RelayAsk => ({
  seq: 1,
  id,
  status: "waiting",
  at,
  request: { repo: "o/new", sessionId: "s-1", role: "release keeper", version: "v1.0.0" },
});

const stateOf = (reads: ProjectReads, listed = true): ConnectState => ({
  repo: "o/new",
  pieces: connectionPieces(listed, reads),
  done: { addedToList: false, madeRule: false },
  checkedAt: NOW,
  checked: true,
});

describe("a request for a project that is not connected yet (rosa-connect-new-repos)", () => {
  let db: Database.Database;
  let book: SqliteAskBook;
  let now: number;
  let reads: ProjectReads;
  let listed: boolean;
  let opened: string[];
  let answers: { id: string; status: string; extra: { reason?: string; missing?: MissingPiece } }[];
  let history: { reason?: string; result: string }[];
  let asks: ReleaseAsks;

  beforeEach(() => {
    db = new Database(":memory:");
    book = SqliteAskBook.open(db);
    now = NOW;
    reads = { installed: false, requiresPullRequest: false, appCanBypass: false };
    listed = false;
    opened = [];
    answers = [];
    history = [];
    asks = new ReleaseAsks({
      book,
      now: () => now,
      connected: () => listed,
      thread: () => ({ project: "new", role: "release-keeper", lastEventAt: NOW - HOUR }),
      openCard: () => undefined,
      cardExists: () => false,
      open: (request) => {
        opened.push(request.repo);
        return Promise.resolve({ id: "e1", repo: request.repo, state: "ready" } as unknown as ReleaseEntry);
      },
      answer: (id, status, extra) => {
        answers.push({ id, status, extra });
        return Promise.resolve();
      },
      history: (entry) => history.push(entry),
      connect: {
        step: () => {
          return Promise.resolve(stateOf(reads, listed));
        },
        refreshIfDue: () => {
          return Promise.resolve(stateOf(reads, listed));
        },
        forget: () => undefined,
        installUrl: () => Promise.resolve("https://github.com/settings/installations"),
      },
    });
  });

  it("is told what is missing, opens no card, and waits for the connection", async () => {
    await asks.take([row("a")]);
    expect(opened).toEqual([]);
    expect(answers).toHaveLength(1);
    expect(answers[0]).toMatchObject({ id: "a", status: "refused", extra: { missing: "not-installed" } });
    expect(book.seen("a")?.outcome).toBe("connecting");
    expect(asks.connecting()).toMatchObject([{ repo: "o/new", asks: 1, since: NOW - HOUR }]);
  });

  it("does not set the connect step going for a thread the office has not heard of", async () => {
    let steps = 0;
    const quiet = new ReleaseAsks({
      book,
      now: () => now,
      connected: () => false,
      thread: () => undefined,
      openCard: () => undefined,
      cardExists: () => false,
      open: () => Promise.reject(new Error("no card")),
      answer: () => Promise.resolve(),
      connect: {
        step: () => {
          steps += 1;
          return Promise.resolve(stateOf(GOOD, true));
        },
        refreshIfDue: () => Promise.resolve(stateOf(GOOD, true)),
        forget: () => undefined,
        installUrl: () => Promise.resolve("https://github.com/settings/installations"),
      },
    });
    await quiet.take([row("a")]);
    expect(steps).toBe(0);
  });

  it("does not set the connect step going for a thread of another role", async () => {
    let steps = 0;
    const other = new ReleaseAsks({
      book,
      now: () => now,
      connected: () => false,
      thread: () => ({ project: "new", role: "builder", lastEventAt: NOW - HOUR }),
      openCard: () => undefined,
      cardExists: () => false,
      open: () => Promise.reject(new Error("no card")),
      answer: () => Promise.resolve(),
      connect: {
        step: () => {
          steps += 1;
          return Promise.resolve(stateOf(GOOD, true));
        },
        refreshIfDue: () => Promise.resolve(stateOf(GOOD, true)),
        forget: () => undefined,
        installUrl: () => Promise.resolve("https://github.com/settings/installations"),
      },
    });
    await other.take([row("a")]);
    expect(steps).toBe(0);
  });

  it("moves on by itself once the pieces are in place: card opened, asker reads accepted", async () => {
    await asks.take([row("a")]);
    reads = GOOD;
    listed = true;
    await asks.recheckConnecting();
    expect(opened).toEqual(["o/new"]);
    expect(answers.at(-1)).toMatchObject({ id: "a", status: "accepted" });
    expect(book.seen("a")?.outcome).toBe("card-open");
    expect(asks.connecting()).toEqual([]);
  });

  it("goes straight to the card when the office finished the connection while looking", async () => {
    reads = GOOD;
    listed = true;
    await asks.take([row("a")]);
    expect(opened).toEqual(["o/new"]);
    expect(answers).toEqual([{ id: "a", status: "card-open", extra: {} }]);
  });

  it("names only what is still missing and tells the asker again only when that changes", async () => {
    await asks.take([row("a")]);
    await asks.recheckConnecting();
    expect(answers).toHaveLength(1);
    reads = { installed: true, requiresPullRequest: false, appCanBypass: false };
    listed = true;
    await asks.recheckConnecting();
    expect(opened).toEqual([]);
    expect(answers).toHaveLength(2);
    expect(answers[1]).toMatchObject({ status: "refused", extra: { missing: "no-rule" } });
    await asks.recheckConnecting();
    expect(answers).toHaveLength(2);
  });

  it("tells an old request it expired when the connection finishes too late", async () => {
    await asks.take([row("a")]);
    now = NOW + 25 * HOUR;
    reads = GOOD;
    listed = true;
    await asks.recheckConnecting();
    expect(opened).toEqual([]);
    expect(answers.at(-1)).toMatchObject({ id: "a", status: "expired" });
    expect(book.seen("a")?.outcome).toBe("expired");
  });

  it("one card for a project: a second ask joins the first and both move on together", async () => {
    await asks.take([row("a"), row("b")]);
    expect(asks.connecting()).toHaveLength(1);
    expect(asks.connecting()[0]?.asks).toBe(2);
    reads = GOOD;
    listed = true;
    await asks.recheckConnecting();
    expect(answers.filter((a) => a.status === "accepted").map((a) => a.id)).toEqual(["a", "b"]);
  });

  it("Not now holds the card for a day, tells the asker, and a new ask in that day opens nothing", async () => {
    await asks.take([row("a")]);
    await asks.notNowConnect("o/new");
    expect(answers.at(-1)).toMatchObject({ id: "a", status: "not-now" });
    expect(asks.connecting()).toEqual([]);
    expect(asks.connectHidden("o/new")).toBe(true);
    await asks.take([row("b")]);
    expect(answers.at(-1)).toMatchObject({ id: "b", status: "not-now" });
    expect(asks.connecting()).toEqual([]);
    now += 25 * HOUR;
    expect(asks.connectHidden("o/new")).toBe(false);
  });

  it("lists a project that finished connecting for a day, with what the office did", async () => {
    await asks.take([row("a")]);
    expect(asks.connected()).toEqual([]);
    reads = GOOD;
    listed = true;
    await asks.recheckConnecting();
    expect(asks.connected()).toEqual([{ repo: "o/new", at: NOW, addedToList: false, madeRule: false }]);
    now += 25 * HOUR;
    expect(asks.connected()).toEqual([]);
  });

  it("writes one quiet History line when the project finishes connecting", async () => {
    await asks.take([row("a")]);
    reads = GOOD;
    listed = true;
    await asks.recheckConnecting();
    expect(history.filter((h) => h.result === "ok")).toHaveLength(1);
  });

  it("a held request (a thread not recognised) stays held after the connection finishes", async () => {
    await asks.take([row("a")]);
    reads = GOOD;
    listed = true;
    const strange = new ReleaseAsks({
      book,
      now: () => now,
      connected: () => true,
      thread: () => undefined,
      openCard: () => undefined,
      cardExists: () => false,
      open: () => Promise.reject(new Error("must not open")),
      answer: (id, status, extra) => {
        answers.push({ id, status, extra });
        return Promise.resolve();
      },
      connect: {
        step: () => Promise.resolve(stateOf(GOOD)),
        refreshIfDue: () => Promise.resolve(stateOf(GOOD)),
        forget: () => undefined,
        installUrl: () => Promise.resolve("https://github.com/settings/installations"),
      },
    });
    await strange.recheckConnecting();
    expect(answers.at(-1)).toMatchObject({ id: "a", status: "held" });
  });
});
