import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { ApprovalLedger } from "./approval.ts";
import { FakeGitHub, HEALTHY } from "./fake-github.ts";
import { ReleaseHistory } from "./history.ts";
import { ReleaseDesk, type ReleaseEntry } from "./release-desk.ts";
import { ReleaseDoor } from "./release-door.ts";
import { Releases, type AskDesk } from "./releases.ts";

const T0 = Date.parse("2026-12-26T10:00:00Z");
const DAY = 24 * 60 * 60 * 1000;

function setup() {
  const clock = { now: T0 };
  const github = new FakeGitHub();
  const bus = new InProcessEventBus<OfficeMessage>();
  const seen: OfficeMessage[] = [];
  bus.subscribe((message) => seen.push(message));
  const ledger = new ApprovalLedger(() => clock.now);
  const history = ReleaseHistory.open(new Database(":memory:"), () => clock.now);
  const door = new ReleaseDoor({ github, ledger, history, allowList: ["o/r", "o/other"] });
  let n = 0;
  const releases = new Releases({
    desk: new ReleaseDesk({ door, ledger, newId: () => `r${String((n += 1))}`, now: () => clock.now }),
    history,
    bus,
    projects: ["o/r", "o/other"],
    now: () => clock.now,
  });
  const closed: { id: string; reason: string; link?: string }[] = [];
  const asks: AskDesk = {
    held: () => [],
    heldDropped: () => 0,
    refusedToday: () => 0,
    expireHeld: () => Promise.resolve(0),
    openAnyway: () => Promise.resolve(),
    dismiss: () => Promise.resolve(),
    entryChanged: () => Promise.resolve(),
    entryClosed: (entry: ReleaseEntry, reason, link) => {
      closed.push({ id: entry.id, reason, ...(link === undefined ? {} : { link }) });
      return Promise.resolve();
    },
  };
  releases.attachAsks(asks);
  const stop = (): void => {
    github.facts = { ...HEALTHY, mainChecks: "failing" };
  };
  const rows = () => history.list().filter((row) => row.action === "publish");
  return { releases, github, history, clock, closed, stop, rows, seen };
}

describe("a new card replaces the older ones", () => {
  it("closes a stopped card as replaced, names the new version, and keeps its stop reason", async () => {
    const { releases, github, stop, rows, closed } = setup();
    stop();
    const old = await releases.request({ repo: "o/r", version: "v0.23.1" });
    github.facts = HEALTHY;
    const fresh = await releases.request({ repo: "o/r", version: "v0.23.2" });
    expect(releases.view().open.map((card) => card.id)).toEqual([fresh.id]);
    expect(rows()[0]).toMatchObject({
      result: "replaced",
      version: "v0.23.1",
      byVersion: "v0.23.2",
      reason: expect.stringMatching(/failing/) as string,
    });
    expect(closed).toEqual([{ id: old.id, reason: "replaced" }]);
  });

  it("replaces a ready card too, and leaves other projects alone", async () => {
    const { releases } = setup();
    await releases.request({ repo: "o/other", version: "v1.1.0" });
    const first = await releases.request({ repo: "o/r", version: "v0.23.1" });
    const second = await releases.request({ repo: "o/r", version: "v0.23.2" });
    const ids = releases.view().open.map((card) => card.id);
    expect(ids).toHaveLength(2);
    expect(ids).toContain(second.id);
    expect(ids).not.toContain(first.id);
  });

  it("is quiet: one change note for the windows and no history line that counts as a release", async () => {
    const { releases, rows, history } = setup();
    await releases.request({ repo: "o/r", version: "v0.23.1" });
    await releases.request({ repo: "o/r", version: "v0.23.2" });
    expect(rows()).toHaveLength(1);
    expect(history.published()).toEqual([]);
  });
});

describe("publishing supersedes the older cards", () => {
  it("closes an older card when a card publishes, but not the one that published", async () => {
    const { releases, github, rows, closed } = setup();
    // Two cards of one project can only exist when one was opened while the other was publishing.
    const older = await releases.request({ repo: "o/r", version: "v0.23.1" });
    const newer = await releases.request({ repo: "o/r", version: "v0.23.2" });
    expect(closed.map((one) => one.id)).toEqual([older.id]);
    await releases.press({ action: "release", id: newer.id });
    expect(github.published.map((call) => call.version)).toEqual(["v0.23.2"]);
    expect(rows().filter((row) => row.result === "superseded")).toHaveLength(0);
    expect(releases.view().done.map((card) => card.id)).toEqual([newer.id]);
  });

  it("closes cards when a release went out another way, on the next look", async () => {
    const { releases, history, rows, closed } = setup();
    const card = await releases.request({ repo: "o/r", version: "v0.23.1" });
    history.add({
      action: "publish",
      repo: "o/r",
      version: "v0.23.2",
      result: "published",
      link: "https://github.com/o/r/releases/tag/v0.23.2",
    });
    expect(await releases.tidy()).toBe(1);
    expect(rows()[0]).toMatchObject({ result: "superseded", version: "v0.23.1", byVersion: "v0.23.2" });
    expect(closed).toEqual([
      { id: card.id, reason: "superseded", link: "https://github.com/o/r/releases/tag/v0.23.2" },
    ]);
    expect(releases.view().open).toEqual([]);
  });

  it("does nothing a second time", async () => {
    const { releases, history } = setup();
    await releases.request({ repo: "o/r", version: "v0.23.1" });
    history.add({ action: "publish", repo: "o/r", version: "v0.23.2", result: "published" });
    await releases.tidy();
    expect(await releases.tidy()).toBe(0);
  });
});

describe("a stopped card nobody touches expires", () => {
  it("closes at three days with its stop reason, and only a stopped card", async () => {
    const { releases, clock, stop, rows, github } = setup();
    stop();
    await releases.request({ repo: "o/r", version: "v0.24.0" });
    github.facts = HEALTHY;
    const ready = await releases.request({ repo: "o/other", version: "v1.1.0" });
    clock.now = T0 + 3 * DAY - 1;
    expect(await releases.tidy()).toBe(0);
    clock.now = T0 + 3 * DAY;
    expect(await releases.tidy()).toBe(1);
    expect(rows()[0]).toMatchObject({ result: "expired", version: "v0.24.0" });
    expect(releases.view().open.map((card) => card.id)).toEqual([ready.id]);
  });

  it("restarts the count on Check again", async () => {
    const { releases, clock, stop } = setup();
    stop();
    const card = await releases.request({ repo: "o/r", version: "v0.24.0" });
    clock.now = T0 + 2 * DAY;
    await releases.press({ action: "check-again", id: card.id });
    clock.now = T0 + 4 * DAY;
    expect(await releases.tidy()).toBe(0);
    clock.now = T0 + 5 * DAY;
    expect(await releases.tidy()).toBe(1);
  });

  it("never expires a ready card", async () => {
    const { releases, clock } = setup();
    await releases.request({ repo: "o/r", version: "v0.24.0" });
    clock.now = T0 + 30 * DAY;
    expect(await releases.tidy()).toBe(0);
  });

  it("closes once on the first look after the office was off, and the periodic pass runs it", async () => {
    const { releases, clock, stop, rows } = setup();
    stop();
    await releases.request({ repo: "o/r", version: "v0.24.0" });
    clock.now = T0 + 20 * DAY;
    await releases.expireHeldAsks();
    await releases.expireHeldAsks();
    expect(rows()).toHaveLength(1);
  });
});

describe("cleaning up never touches GitHub", () => {
  it("makes no call to GitHub for any closing", async () => {
    const { releases, github, history, clock, stop } = setup();
    stop();
    await releases.request({ repo: "o/r", version: "v0.23.1" });
    await releases.request({ repo: "o/r", version: "v0.23.2" });
    history.add({ action: "publish", repo: "o/r", version: "v0.23.3", result: "published" });
    clock.now = T0 + 9 * DAY;
    const before = {
      inspected: github.inspected,
      heads: github.headReads,
      published: github.published.length,
    };
    github.failInspect = true;
    github.failHead = true;
    github.refuse = true;
    await releases.tidy();
    await releases.expireHeldAsks();
    expect({
      inspected: github.inspected,
      heads: github.headReads,
      published: github.published.length,
    }).toEqual(before);
  });
});
