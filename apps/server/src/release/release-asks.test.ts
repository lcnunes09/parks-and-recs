import { refusalWords } from "./connection-pieces.ts";
import Database from "better-sqlite3";
import { beforeEach, describe, expect, it } from "vitest";
import { SqliteAskBook } from "./ask-book.ts";
import type { KnownThread } from "./ask-checks.ts";
import type { AskedBy, ReleaseEntry } from "./release-desk.ts";
import type { HistoryEntry } from "./history.ts";
import { ReleaseAsks, type RelayAsk } from "./release-asks.ts";

const NOW = Date.parse("2026-12-20T12:00:00Z");
const HOUR = 60 * 60 * 1_000;

const entry = (change: Partial<ReleaseEntry> = {}): ReleaseEntry => ({
  id: "e1",
  repo: "o/project",
  version: "v1.1.0",
  sha: "a".repeat(40),
  notes: "n",
  state: "ready",
  checks: [],
  releaseWorkflows: [],
  immutableReleases: false,
  suggested: true,
  ...change,
});

const row = (
  id: string,
  change: Partial<RelayAsk> = {},
  request: Record<string, unknown> = {},
): RelayAsk => ({
  seq: 1,
  id,
  status: "waiting",
  at: NOW - HOUR,
  request: { repo: "o/project", sessionId: "s-1", role: "release keeper", ...request },
  ...change,
});

interface Setup {
  asks: ReleaseAsks;
  book: SqliteAskBook;
  opened: { repo: string; version?: string; askedBy: AskedBy }[];
  answers: { id: string; status: string; extra: { reason?: string; link?: string; missing?: string } }[];
  said: string[];
  history: HistoryEntry[];
  state: {
    entry: ReleaseEntry;
    open: string | undefined;
    thread: KnownThread | undefined;
    connected: boolean;
    failOpen: boolean;
    cards: Set<string>;
    failAnswer: boolean;
  };
}

let s: Setup;
let db: Database.Database;

function build(now = NOW): Setup {
  const book = SqliteAskBook.open(db);
  const state: Setup["state"] = {
    entry: entry(),
    open: undefined,
    thread: { project: "project", role: "release-keeper", lastEventAt: NOW - HOUR },
    connected: true,
    failOpen: false,
    cards: new Set(),
    failAnswer: false,
  };
  const opened: Setup["opened"] = [];
  const answers: Setup["answers"] = [];
  const said: string[] = [];
  const history: HistoryEntry[] = [];
  const asks = new ReleaseAsks({
    book,
    now: () => now,
    connected: () => state.connected,
    thread: () => state.thread,
    openCard: () => state.open,
    cardExists: (id) => state.cards.has(id),
    open: (request) => {
      opened.push(request);
      if (state.failOpen) return Promise.reject(new Error("GitHub is down"));
      state.cards.add(state.entry.id);
      return Promise.resolve({ ...state.entry, askedBy: request.askedBy });
    },
    answer: (id, status, extra) => {
      answers.push({ id, status, extra });
      return state.failAnswer ? Promise.reject(new Error("relay down")) : Promise.resolve();
    },
    say: (text) => said.push(text),
    history: (entry) => history.push(entry),
  });
  return { asks, book, opened, answers, said, history, state };
}

beforeEach(() => {
  db = new Database(":memory:");
  s = build();
});

describe("picking up requests", () => {
  it("opens the card for a good request, says who asked and tells the asker the card is open", async () => {
    await s.asks.take([row("a", {}, { version: "v1.1.0", line: "all merged" })]);

    expect(s.opened).toEqual([
      {
        repo: "o/project",
        version: "v1.1.0",
        askedBy: {
          thread: "s-1",
          role: "release keeper",
          at: NOW - HOUR,
          pickedUpAt: NOW,
          recognised: true,
          version: "v1.1.0",
          line: "all merged",
        },
      },
    ]);
    expect(s.answers).toEqual([{ id: "a", status: "card-open", extra: {} }]);
    expect(s.book.seen("a")).toMatchObject({ outcome: "card-open", entryId: "e1" });
  });

  it("links the thread of a recognised asker, built from its thread id, and never for a stranger", async () => {
    s.state.thread = {
      project: "project",
      role: "release-keeper",
      threadId: "cse_abc1234567890",
      lastEventAt: NOW - HOUR,
    };
    await s.asks.take([row("a")]);
    expect(s.opened[0]?.askedBy.threadLink).toBe("https://claude.ai/code/session_abc1234567890");

    s.asks.held();
    s.state.thread = undefined;
    await s.asks.take([row("b", {}, { repo: "o/project", sessionId: "s-2" })]);
    await s.asks.openAnyway("b");
    expect(s.opened[1]?.askedBy).not.toHaveProperty("threadLink");
  });

  it("opens without a version when the request names none (the desk proposes one)", async () => {
    await s.asks.take([row("a")]);
    expect(s.opened[0]).not.toHaveProperty("version");
  });

  it("never opens the same request twice, even after a restart", async () => {
    await s.asks.take([row("a")]);
    const second = build();
    await second.asks.take([row("a")]);

    expect(second.opened).toEqual([]);
    expect(second.answers).toEqual([]);
  });

  it("ignores rows that are not waiting (its own answers coming back, replaced, expired)", async () => {
    await s.asks.take([
      row("a", { status: "card-open" }),
      row("b", { status: "replaced" }),
      row("c", { status: "expired" }),
    ]);
    expect(s.opened).toEqual([]);
    expect(s.answers).toEqual([]);
  });

  it("skips a request that fails the office's own checks of the shape, without opening anything", async () => {
    await s.asks.take([row("a", {}, { version: "banana" }), row("b", { request: "nonsense" })]);
    expect(s.opened).toEqual([]);
    expect(s.answers.map((a) => a.status)).toEqual(["refused", "refused"]);
  });

  it("expires a request older than a day and tells the asker", async () => {
    await s.asks.take([row("a", { at: NOW - 25 * HOUR })]);
    expect(s.opened).toEqual([]);
    expect(s.answers).toEqual([{ id: "a", status: "expired", extra: {} }]);
  });

  it("leaves a quiet history line for a request that expired before the office picked it up", async () => {
    await s.asks.take([row("a", { at: NOW - 25 * HOUR }, { version: "v1.1.0" })]);
    expect(s.history).toEqual([
      {
        action: "request",
        repo: "o/project",
        version: "v1.1.0",
        result: "expired",
        askedAt: NOW - 25 * HOUR,
      },
    ]);
  });

  it("refuses a project that is not connected, with the reason", async () => {
    s.state.connected = false;
    await s.asks.take([row("a")]);
    expect(s.opened).toEqual([]);
    expect(s.answers).toEqual([
      {
        id: "a",
        status: "refused",
        extra: { reason: refusalWords("not-connected"), missing: "not-connected" },
      },
    ]);
  });

  it("counts a refused request and lists it nowhere", async () => {
    s.state.connected = false;
    await s.asks.take([row("a"), row("b", {}, { version: "banana" })]);
    expect(s.asks.refusedToday()).toBe(2);
    expect(s.asks.held()).toEqual([]);
    expect(s.history).toEqual([]);
  });

  it("holds an unknown asker aside: no card, listed with who it claims to be, asker told it is held", async () => {
    s.state.thread = undefined;
    await s.asks.take([row("a", {}, { line: "please release" })]);

    expect(s.opened).toEqual([]);
    expect(s.answers[0]).toMatchObject({ id: "a", status: "held" });
    expect(s.asks.held()).toEqual([
      {
        id: "a",
        repo: "o/project",
        thread: "s-1",
        role: "release keeper",
        at: NOW - HOUR,
        reason: { code: "never-heard" },
        line: "please release",
      },
    ]);
  });

  it("tells the asker only that it is held, never why", async () => {
    s.state.thread = { project: "project", role: "builder", lastEventAt: NOW - HOUR };
    await s.asks.take([row("a")]);
    expect(s.answers).toEqual([{ id: "a", status: "held", extra: {} }]);
    expect(s.asks.held()[0]?.reason).toEqual({ code: "role-differs", reported: "builder" });
  });

  it("does not open a second card for a project that already has one, and says so", async () => {
    s.state.open = "e9";
    await s.asks.take([row("a")]);
    expect(s.opened).toEqual([]);
    expect(s.answers[0]).toMatchObject({ status: "card-open" });
    expect(s.book.seen("a")).toMatchObject({ outcome: "card-open", entryId: "e9" });
  });

  it("does not ask again for a version the owner said not now to", async () => {
    s.book.rememberNotNow("o/project", "v1.1.0", NOW - HOUR);
    await s.asks.take([row("a", {}, { version: "v1.1.0" })]);
    expect(s.opened).toEqual([]);
    expect(s.answers[0]).toMatchObject({ status: "not-now" });
  });

  it("forgets a not-now after a day", async () => {
    s.book.rememberNotNow("o/project", "v1.1.0", NOW - 25 * HOUR);
    await s.asks.take([row("a", {}, { version: "v1.1.0" })]);
    expect(s.opened).toHaveLength(1);
  });

  it("tells the asker 'stopped' with the reason when the card opens stopped, and keeps going", async () => {
    s.state.entry = entry({ state: "stopped", reason: "main is not green" });
    await s.asks.take([row("a"), row("b", {}, { repo: "o/project" })]);
    expect(s.answers[0]).toEqual({ id: "a", status: "stopped", extra: { reason: "main is not green" } });
  });

  it("answers 'stopped' when the project cannot be checked, and does not try again", async () => {
    s.state.failOpen = true;
    await s.asks.take([row("a")]);
    expect(s.answers[0]).toMatchObject({ id: "a", status: "stopped" });
    s.state.failOpen = false;
    await s.asks.take([row("a")]);
    expect(s.opened).toHaveLength(1);
  });

  it("carries on when the relay cannot be told, and says so once", async () => {
    s.state.failAnswer = true;
    await s.asks.take([row("a")]);
    expect(s.book.seen("a")?.outcome).toBe("card-open");
    expect(s.said).toHaveLength(1);
  });
});

describe("the held list", () => {
  beforeEach(async () => {
    s.state.thread = undefined;
    await s.asks.take([row("a", {}, { version: "v2.0.0" })]);
    s.answers.length = 0;
  });

  it("opens the card anyway on the owner's press, marked as not recognised, and tells the asker", async () => {
    await s.asks.openAnyway("a");

    expect(s.opened[0]).toMatchObject({
      repo: "o/project",
      version: "v2.0.0",
      // The wait is how long the request sat before the office picked it up, not how long it sat in the list.
      askedBy: { recognised: false, at: NOW - HOUR, pickedUpAt: NOW, version: "v2.0.0" },
    });
    expect(s.asks.held()).toEqual([]);
    expect(s.answers[0]).toMatchObject({ id: "a", status: "card-open" });
  });

  it("dismisses on the owner's press and tells the asker it was not accepted", async () => {
    await s.asks.dismiss("a");

    expect(s.asks.held()).toEqual([]);
    expect(s.opened).toEqual([]);
    expect(s.answers).toEqual([{ id: "a", status: "dismissed", extra: {} }]);
  });

  it("writes a history line for a dismissed request saying what it claimed, in plain words", async () => {
    await s.asks.dismiss("a");
    expect(s.history).toEqual([
      {
        action: "request",
        repo: "o/project",
        version: "v2.0.0",
        result: "dismissed",
        reason: "claimed Release keeper · thread s-1",
        askedAt: NOW - HOUR,
      },
    ]);
  });

  it("does nothing for an id that is not held", async () => {
    await s.asks.openAnyway("zzz");
    await s.asks.dismiss("zzz");
    expect(s.opened).toEqual([]);
    expect(s.answers).toEqual([]);
  });

  it("will not open anyway a request that lapsed while it sat in the list", async () => {
    const later = build(NOW + 25 * HOUR);
    await later.asks.openAnyway("a");
    expect(later.opened).toEqual([]);
    expect(later.asks.held()).toEqual([]);
  });
});

describe("a held request whose thread is heard from afterwards", () => {
  beforeEach(async () => {
    // The office read the request before it had caught up with the thread's own notes.
    s.state.thread = undefined;
    await s.asks.take([row("a", {}, { version: "v2.0.0" })]);
    s.answers.length = 0;
  });

  it("opens the card as recognised once the office has heard from that thread, and tells the asker", async () => {
    s.state.thread = { project: "project", role: "release-keeper", lastEventAt: NOW - HOUR };
    const opened = await s.asks.recheckHeld();

    expect(opened).toBe(1);
    expect(s.asks.held()).toEqual([]);
    expect(s.opened[0]).toMatchObject({ askedBy: { recognised: true, version: "v2.0.0" } });
    expect(s.answers[0]).toMatchObject({ id: "a", status: "card-open" });
  });

  it("keeps holding it while the office still has not heard from the thread", async () => {
    expect(await s.asks.recheckHeld()).toBe(0);
    expect(s.opened).toEqual([]);
    expect(s.asks.held()).toHaveLength(1);
  });

  it("keeps holding it when the thread turns out to be another role or another project", async () => {
    s.state.thread = { project: "project", role: "builder", lastEventAt: NOW - HOUR };
    expect(await s.asks.recheckHeld()).toBe(0);
    s.state.thread = { project: "other", role: "release-keeper", lastEventAt: NOW - HOUR };
    expect(await s.asks.recheckHeld()).toBe(0);
    expect(s.opened).toEqual([]);
    expect(s.asks.held()).toHaveLength(1);
  });

  it("does not open a second card when one is already open for the project", async () => {
    s.state.thread = { project: "project", role: "release-keeper", lastEventAt: NOW - HOUR };
    s.state.open = "e9";
    expect(await s.asks.recheckHeld()).toBe(0);
    expect(s.opened).toEqual([]);
  });
});

describe("held requests that grow old or too many", () => {
  it("expires a held request more than a day old: it leaves the list, a history line is written, the asker is told", async () => {
    s.state.thread = undefined;
    await s.asks.take([row("a", { at: NOW - 23 * HOUR }, { version: "v2.0.0" })]);
    s.answers.length = 0;

    const later = build(NOW + 2 * HOUR);
    expect(await later.asks.expireHeld()).toBe(1);

    expect(later.asks.held()).toEqual([]);
    expect(later.answers).toEqual([{ id: "a", status: "expired", extra: {} }]);
    expect(later.history).toEqual([
      {
        action: "request",
        repo: "o/project",
        version: "v2.0.0",
        result: "expired",
        askedAt: NOW - 23 * HOUR,
      },
    ]);
    expect(later.book.seen("a")?.outcome).toBe("expired");
  });

  it("leaves a younger held request alone, and says nothing", async () => {
    s.state.thread = undefined;
    await s.asks.take([row("a")]);
    expect(await s.asks.expireHeld()).toBe(0);
    expect(s.asks.held()).toHaveLength(1);
    expect(s.history).toEqual([]);
  });

  it("keeps twenty, drops the oldest, counts them and tells their threads they were not accepted", async () => {
    s.state.thread = undefined;
    const rows = Array.from({ length: 22 }, (_, i) =>
      row(
        `r${String(i)}`,
        { seq: i + 1, at: NOW - HOUR + i },
        { repo: "o/project", sessionId: `s-${String(i)}` },
      ),
    );
    await s.asks.take(rows);

    expect(s.asks.held()).toHaveLength(20);
    expect(s.asks.heldDropped()).toBe(2);
    const dismissed = s.answers.filter((a) => a.status === "dismissed").map((a) => a.id);
    expect(dismissed).toEqual(["r0", "r1"]);
  });
});

describe("telling the asker what became of the card", () => {
  beforeEach(async () => {
    await s.asks.take([row("a", {}, { version: "v1.1.0" })]);
    s.answers.length = 0;
  });

  it("says released, with the public link", async () => {
    await s.asks.entryChanged(
      entry({ state: "done", link: "https://github.com/o/project/releases/tag/v1.1.0" }),
    );
    expect(s.answers).toEqual([
      { id: "a", status: "released", extra: { link: "https://github.com/o/project/releases/tag/v1.1.0" } },
    ]);
    expect(s.book.seen("a")?.outcome).toBe("released");
  });

  it("says not-now, and remembers it for a day so the same version is not asked again", async () => {
    await s.asks.entryChanged(entry({ state: "held" }));
    expect(s.answers[0]).toMatchObject({ status: "not-now" });
    expect(s.book.notNowSince("o/project", "v1.1.0", NOW - HOUR)).toBe(true);
  });

  it("says stopped with a short plain reason, never the notes", async () => {
    await s.asks.entryChanged(
      entry({ state: "stopped", reason: "Main is red.\nSecond line <b>x</b>", notes: "SECRET NOTES" }),
    );
    expect(s.answers[0]).toEqual({
      id: "a",
      status: "stopped",
      extra: { reason: "Main is red. Second line bx/b" },
    });
    expect(JSON.stringify(s.answers)).not.toContain("SECRET NOTES");
  });

  it("drops a reason that looks like a secret", async () => {
    await s.asks.entryChanged(entry({ state: "stopped", reason: `token ghp_${"a".repeat(36)}` }));
    expect(s.answers[0]?.extra).toEqual({});
  });

  it("says nothing about a card that no request opened, or when the word has not changed", async () => {
    await s.asks.entryChanged(entry({ id: "other" }));
    await s.asks.entryChanged(entry({ state: "ready" }));
    expect(s.answers).toEqual([]);
  });
});

describe("two requests for the same open card", () => {
  it("tells both askers when the card is released, and a restart brings back neither", async () => {
    // The first request opens a card that stops; the second finds that card still open and shares it.
    s.state.entry = entry({ state: "stopped", reason: "The main line's checks are running." });
    await s.asks.take([row("a")]);
    s.state.open = "e1";
    await s.asks.take([row("b", { at: NOW - HOUR / 2 })]);

    const released = entry({ state: "done", link: "https://github.com/o/project/releases/tag/v1.1.0" });
    await s.asks.entryChanged(released);

    expect(s.answers.filter((a) => a.status === "released").map((a) => a.id)).toEqual(["a", "b"]);
    const restarted = build();
    restarted.state.cards = new Set();
    await restarted.asks.recover();
    expect(restarted.opened).toEqual([]);
  });
});

describe("after a restart", () => {
  it("opens the card again for a request whose card was lost, once, and not for one already answered", async () => {
    await s.asks.take([row("a")]);
    s.state.entry = entry({ id: "e2", repo: "o/other" });
    s.state.thread = { project: "other", role: "release-keeper", lastEventAt: NOW - HOUR };
    await s.asks.take([row("b", {}, { repo: "o/other" })]);
    await s.asks.entryChanged(
      entry({ id: "e1", state: "done", link: "https://github.com/o/project/releases/tag/v1" }),
    );
    const restarted = build();
    restarted.state.cards = new Set();

    await restarted.asks.recover();

    expect(restarted.opened.map((o) => o.repo)).toEqual(["o/other"]);
  });

  it("opens a card again with the same asker block: still not recognised, same wait", async () => {
    s.state.thread = undefined;
    await s.asks.take([row("a", { at: NOW - 3 * HOUR }, { version: "v2.0.0" })]);
    await s.asks.openAnyway("a");
    const restarted = build(NOW + HOUR);
    restarted.state.cards = new Set();

    await restarted.asks.recover();

    expect(restarted.opened[0]?.askedBy).toMatchObject({
      recognised: false,
      at: NOW - 3 * HOUR,
      pickedUpAt: NOW,
      version: "v2.0.0",
    });
  });

  it("does not reopen a card that still exists, or a request older than a day", async () => {
    await s.asks.take([row("a")]);
    const restarted = build();
    restarted.state.cards = new Set(["e1"]);
    await restarted.asks.recover();
    expect(restarted.opened).toEqual([]);

    const old = build(NOW + 25 * HOUR);
    old.state.cards = new Set();
    await old.asks.recover();
    expect(old.opened).toEqual([]);
  });
});
