import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { ApprovalLedger } from "./approval.ts";
import { FakeGitHub } from "./fake-github.ts";
import { ReleaseHistory } from "./history.ts";
import { ReleaseDesk, type ReleaseEntry } from "./release-desk.ts";
import { ReleaseDoor } from "./release-door.ts";
import { parseReleasePress, Releases, type AskDesk } from "./releases.ts";

function setup() {
  const github = new FakeGitHub();
  const bus = new InProcessEventBus<OfficeMessage>();
  const ledger = new ApprovalLedger(() => 1_000);
  const history = ReleaseHistory.open(new Database(":memory:"), () => 1_000);
  const door = new ReleaseDoor({ github, ledger, history, allowList: ["o/r"] });
  let n = 0;
  const releases = new Releases({
    desk: new ReleaseDesk({ door, ledger, newId: () => `r${String((n += 1))}` }),
    history,
    bus,
    projects: ["o/r"],
  });
  const calls: string[] = [];
  const state = { refused: 3, expired: 0 };
  const changed: ReleaseEntry[] = [];
  const asks: AskDesk = {
    held: () =>
      state.expired > 0
        ? []
        : [
            {
              id: "a",
              repo: "o/r",
              thread: "s",
              role: "release keeper",
              at: 1,
              reason: { code: "never-heard" },
            },
          ],
    heldDropped: () => 2,
    refusedToday: () => state.refused,
    expireHeld: () => {
      calls.push("expire");
      return Promise.resolve(state.expired);
    },
    openAnyway: (id) => {
      calls.push(`open-anyway ${id}`);
      return Promise.resolve();
    },
    dismiss: (id) => {
      calls.push(`dismiss ${id}`);
      return Promise.resolve();
    },
    entryChanged: (entry) => {
      changed.push(entry);
      return Promise.resolve();
    },
  };
  return { releases, asks, calls, changed, github, state, bus };
}

describe("presses from a window for held requests", () => {
  it("reads open-anyway and dismiss with the request's id, and nothing else about them", () => {
    expect(parseReleasePress({ type: "release", action: "open-anyway", id: "a".repeat(32) })).toEqual({
      action: "open-anyway",
      id: "a".repeat(32),
    });
    expect(parseReleasePress({ type: "release", action: "dismiss", id: "x" })).toEqual({
      action: "dismiss",
      id: "x",
    });
    expect(parseReleasePress({ type: "release", action: "dismiss" })).toBeUndefined();
    expect(parseReleasePress({ type: "release", action: "approve", id: "x" })).toBeUndefined();
  });

  it("hands them to the asks, and changes nothing without asks", async () => {
    const { releases, asks, calls } = setup();
    await releases.press({ action: "dismiss", id: "a" });
    expect(calls).toEqual([]);

    releases.attachAsks(asks);
    await releases.press({ action: "open-anyway", id: "a" });
    await releases.press({ action: "dismiss", id: "a" });
    expect(calls).toEqual(["open-anyway a", "dismiss a"]);
  });

  it("shows the held list and how many were dropped in the view", () => {
    const { releases, asks } = setup();
    expect(releases.view()).toMatchObject({ asked: [], askedDropped: 0 });

    releases.attachAsks(asks);
    expect(releases.view()).toMatchObject({
      asked: [{ id: "a", repo: "o/r" }],
      askedDropped: 2,
      refusedToday: 3,
    });
  });

  it("shows no refused count without asks", () => {
    expect(setup().releases.view().refusedToday).toBe(0);
  });
});

describe("telling every window when the held list or the refused count changes", () => {
  it("publishes once when something changed, and stays quiet when nothing did", () => {
    const { releases, asks, bus, state } = setup();
    const seen: string[] = [];
    bus.subscribe((message) => seen.push(message.kind));
    releases.attachAsks(asks);

    releases.askListsChanged();
    releases.askListsChanged();
    expect(seen.filter((kind) => kind === "releases_changed")).toHaveLength(1);

    state.refused = 4;
    releases.askListsChanged();
    expect(seen.filter((kind) => kind === "releases_changed")).toHaveLength(2);
  });

  it("expires old held requests and tells every window when any left", async () => {
    const { releases, asks, bus, state, calls } = setup();
    const seen: string[] = [];
    bus.subscribe((message) => seen.push(message.kind));
    releases.attachAsks(asks);
    releases.askListsChanged();
    seen.length = 0;

    expect(await releases.expireHeldAsks()).toBe(0);
    expect(seen).toEqual([]);
    state.expired = 1;
    expect(await releases.expireHeldAsks()).toBe(1);
    expect(calls).toEqual(["expire", "expire"]);
    expect(seen).toEqual(["releases_changed"]);
  });
});

describe("telling the asks when a card changes", () => {
  it("after a request opens a card, after a press of Not now, and after Release", async () => {
    const { releases, asks, changed } = setup();
    releases.attachAsks(asks);

    const entry = await releases.request({ repo: "o/r" });
    await releases.press({ action: "check-again", id: entry.id });
    await releases.press({ action: "not-now", id: entry.id });
    await releases.press({ action: "check-again", id: entry.id });
    await releases.press({ action: "release", id: entry.id });

    expect(changed.map((c) => c.state)).toEqual(["ready", "held", "ready", "done"]);
  });

  it("never makes a window press able to release a card for a stranger: open-anyway only opens a card", async () => {
    const { releases, asks, github } = setup();
    releases.attachAsks(asks);
    await releases.press({ action: "open-anyway", id: "a" });
    expect(github.published).toEqual([]);
  });
});
