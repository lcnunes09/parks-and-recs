import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";
import { SqliteAskBook } from "./ask-book.ts";
import { decideAsk, type AskFacts } from "./ask-checks.ts";
import type { ReleaseEntry } from "./release-desk.ts";
import { ReleaseAsks, type RelayAsk } from "./release-asks.ts";

const NOW = Date.parse("2026-12-26T12:00:00Z");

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

const row = (id: string, request: Record<string, unknown> = {}, at = NOW - 1000): RelayAsk => ({
  seq: 1,
  id,
  status: "waiting",
  at,
  request: { repo: "o/project", sessionId: "s-1", role: "release keeper", ...request },
});

function build(refreshed?: () => ReleaseEntry) {
  const book = SqliteAskBook.open(new Database(":memory:"));
  const answers: { id: string; status: string; extra: { reason?: string; link?: string } }[] = [];
  const opened: unknown[] = [];
  const cards = new Set<string>();
  const state = { open: undefined as string | undefined, openVersion: undefined as string | undefined };
  const asks = new ReleaseAsks({
    book,
    now: () => NOW,
    connected: () => true,
    thread: () => ({ project: "project", role: "release-keeper", lastEventAt: NOW - 1000 }),
    openCard: () => state.open,
    openCardVersion: () => state.openVersion,
    cardExists: (id) => cards.has(id),
    open: (request) => {
      opened.push(request);
      const id = `e${String(opened.length)}`;
      cards.add(id);
      return Promise.resolve(
        entry({ id, ...(request.version === undefined ? {} : { version: request.version }) }),
      );
    },
    ...(refreshed === undefined ? {} : { refresh: () => Promise.resolve(refreshed()) }),
    answer: (id, status, extra) => {
      answers.push({ id, status, extra });
      return Promise.resolve();
    },
  });
  return { asks, book, answers, opened, state, cards };
}

describe("a resend reuses the card", () => {
  it("answers card-open and opens nothing when the same version is asked again", async () => {
    const s = build(() => entry());
    s.state.open = "e1";
    s.state.openVersion = "v1.1.0";
    await s.asks.take([row("a", { version: "v1.1.0" })]);
    expect(s.opened).toEqual([]);
    expect(s.answers).toEqual([{ id: "a", status: "card-open", extra: {} }]);
  });

  it("reads the checks of a stopped card again and tells the asker the new result", async () => {
    const s = build(() => entry({ state: "stopped", reason: "Checks are failing" }));
    s.state.open = "e1";
    s.state.openVersion = "v1.1.0";
    await s.asks.take([row("a", { version: "v1.1.0" })]);
    expect(s.answers).toEqual([{ id: "a", status: "stopped", extra: { reason: "Checks are failing" } }]);
    expect(s.book.seen("a")).toMatchObject({ outcome: "stopped", entryId: "e1" });
  });

  it("refreshes the card when no version is named, and opens no second card", async () => {
    const s = build(() => entry());
    s.state.open = "e1";
    s.state.openVersion = "v1.1.0";
    await s.asks.take([row("a")]);
    expect(s.opened).toEqual([]);
    expect(s.answers[0]?.status).toBe("card-open");
  });

  it("opens a new card for a different version (the desk replaces the older one)", async () => {
    const s = build(() => entry());
    s.state.open = "e1";
    s.state.openVersion = "v1.1.0";
    await s.asks.take([row("a", { version: "v1.2.0" })]);
    expect(s.opened).toHaveLength(1);
  });

  it("still answers card-open when the refresh fails", async () => {
    const s = build(() => {
      throw new Error("GitHub is down");
    });
    s.state.open = "e1";
    s.state.openVersion = "v1.1.0";
    await s.asks.take([row("a", { version: "v1.1.0" })]);
    expect(s.answers).toEqual([{ id: "a", status: "card-open", extra: {} }]);
  });
});

describe("the asker reads what became of its card", () => {
  const request = (): Setup => {
    const s = build();
    return s;
  };
  type Setup = ReturnType<typeof build>;

  it("reads replaced with a short fixed reason", async () => {
    const s = request();
    await s.asks.take([row("a", { version: "v1.1.0" })]);
    s.answers.length = 0;
    await s.asks.entryClosed(entry({ id: "e1" }), "replaced");
    expect(s.answers).toEqual([
      { id: "a", status: "replaced", extra: { reason: "a newer request took its place" } },
    ]);
    expect(s.book.seen("a")?.outcome).toBe("replaced");
  });

  it("reads superseded with the public link, and expired with a reason and no link", async () => {
    const s = request();
    await s.asks.take([row("a", { version: "v1.1.0" }), row("b", { version: "v1.1.0" })]);
    s.answers.length = 0;
    await s.asks.entryClosed(
      entry({ id: "e1" }),
      "superseded",
      "https://github.com/o/project/releases/tag/v1.2.0",
    );
    expect(s.answers.map((one) => one.status)).toEqual(["superseded"]);
    expect(s.answers[0]?.extra.link).toBe("https://github.com/o/project/releases/tag/v1.2.0");
    s.answers.length = 0;
    await s.asks.entryClosed(
      entry({ id: "e1" }),
      "expired",
      "https://github.com/o/project/releases/tag/v1.2.0",
    );
    expect(s.answers[0]).toMatchObject({
      status: "expired",
      extra: { reason: "stopped with no action for 3 days" },
    });
    expect(s.answers[0]?.extra.link).toBeUndefined();
  });

  it("is not brought back after a restart", async () => {
    const s = request();
    await s.asks.take([row("a", { version: "v1.1.0" })]);
    await s.asks.entryClosed(entry({ id: "e1" }), "expired");
    s.cards.clear();
    s.opened.length = 0;
    await s.asks.recover();
    expect(s.opened).toEqual([]);
  });
});

describe("after a restart only the newest request of a project comes back", () => {
  it("reopens one card, joins a request for the same version to it, and reads replaced for another version", async () => {
    const s = build();
    await s.asks.take([
      row("old", { version: "v1.0.0" }, NOW - 3000),
      row("same", { version: "v1.1.0" }, NOW - 2000),
      row("new", { version: "v1.1.0" }, NOW - 1000),
    ]);
    s.cards.clear();
    s.opened.length = 0;
    s.answers.length = 0;
    await s.asks.recover();
    expect(s.opened).toHaveLength(1);
    expect(s.answers).toEqual([
      { id: "old", status: "replaced", extra: { reason: "a newer request took its place" } },
    ]);
    expect(s.book.seen("same")?.entryId).toBe(s.book.seen("new")?.entryId);
  });
});

describe("the open-card check", () => {
  const facts = (change: Partial<AskFacts> = {}): AskFacts => ({
    request: { repo: "o/r", sessionId: "s", role: "release keeper", version: "v1.2.0" },
    askedAt: NOW - 1000,
    now: NOW,
    connected: () => true,
    thread: () => ({ project: "r", role: "release-keeper", lastEventAt: NOW }),
    notNow: () => false,
    openCard: () => "e1",
    ...change,
  });

  it("is already open for the same version or no version, and not for a different one", () => {
    expect(decideAsk(facts({ openCardVersion: () => "v1.2.0" })).kind).toBe("already-open");
    expect(decideAsk(facts({ openCardVersion: () => "v1.1.0" })).kind).toBe("open");
    const noVersion = facts({ openCardVersion: () => "v1.1.0" });
    expect(
      decideAsk({ ...noVersion, request: { repo: "o/r", sessionId: "s", role: "release keeper" } }).kind,
    ).toBe("already-open");
  });
});
