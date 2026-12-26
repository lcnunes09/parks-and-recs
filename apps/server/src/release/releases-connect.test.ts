import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { ApprovalLedger } from "./approval.ts";
import type { ConnectState } from "./connect-flow.ts";
import { connectionPieces } from "./connection-pieces.ts";
import { FakeGitHub } from "./fake-github.ts";
import { ReleaseHistory } from "./history.ts";
import { ReleaseDesk } from "./release-desk.ts";
import { ReleaseDoor } from "./release-door.ts";
import { parseReleasePress, Releases, type AskDesk } from "./releases.ts";

const waiting: ConnectState = {
  repo: "o/new",
  pieces: connectionPieces(false, { installed: false, requiresPullRequest: false, appCanBypass: false }),
  done: { addedToList: false, madeRule: false },
  checkedAt: 5_000,
  checked: true,
};

function setup() {
  const github = new FakeGitHub();
  const bus = new InProcessEventBus<OfficeMessage>();
  const ledger = new ApprovalLedger(() => 1_000);
  const history = ReleaseHistory.open(new Database(":memory:"), () => 1_000);
  const door = new ReleaseDoor({ github, ledger, history, allowList: ["o/r"] });
  const releases = new Releases({
    desk: new ReleaseDesk({ door, ledger, newId: () => "r1" }),
    history,
    bus,
    projects: ["o/r"],
    now: () => 9_000,
  });
  const calls: string[] = [];
  const asks: AskDesk = {
    held: () => [],
    heldDropped: () => 0,
    refusedToday: () => 0,
    expireHeld: () => Promise.resolve(0),
    openAnyway: () => Promise.resolve(),
    dismiss: () => Promise.resolve(),
    entryChanged: () => Promise.resolve(),
    connecting: () => [{ repo: "o/new", asks: 2, since: 1_000, state: waiting }],
    connected: () => [{ repo: "o/done", at: 8_000, addedToList: true, madeRule: true }],
    notNowConnect: (repo) => {
      calls.push(`connect-not-now ${repo}`);
      return Promise.resolve();
    },
  };
  releases.attachAsks(asks);
  return { releases, calls, bus };
}

describe("the connect card's data (rosa-connect-new-repos)", () => {
  it("lists a waiting project with its three pieces and the first one missing", () => {
    const { releases } = setup();
    const card = releases.view().connecting.find((one) => one.repo === "o/new");
    expect(card).toEqual({
      repo: "o/new",
      kind: "waiting",
      asks: 2,
      since: 1_000,
      checkedAt: 5_000,
      installed: "missing",
      list: "missing",
      rule: "unknown",
      missing: "not-installed",
      installUrl: "https://github.com/settings/installations",
    });
  });

  it("lists a project that just finished connecting, with what the office did", () => {
    const { releases } = setup();
    expect(releases.view().connecting.find((one) => one.repo === "o/done")).toEqual({
      repo: "o/done",
      kind: "connected",
      checkedAt: 8_000,
      addedToList: true,
      madeRule: true,
    });
  });

  it("has none when nothing waits", () => {
    const { releases } = setup();
    releases.attachAsks({ ...({} as AskDesk), held: () => [], heldDropped: () => 0, refusedToday: () => 0 });
    expect(releases.view().connecting).toEqual([]);
  });
});

describe("telling the windows", () => {
  it("speaks again when a connect card changes, and stays quiet when nothing did", () => {
    const { releases, bus } = setup();
    const heard: string[] = [];
    bus.subscribe((message) => heard.push(message.kind));
    releases.askListsChanged();
    expect(heard).toEqual(["releases_changed"]);
    releases.askListsChanged();
    expect(heard).toEqual(["releases_changed"]);
  });
});

describe("Not now on a connect card", () => {
  it("is read from a window with the project's name as its id, and only for a plain name", () => {
    expect(parseReleasePress({ type: "release", action: "connect-not-now", id: "o/new" })).toEqual({
      action: "connect-not-now",
      id: "o/new",
    });
    expect(parseReleasePress({ type: "release", action: "connect-not-now", id: "../x" })).toBeUndefined();
  });

  it("holds the card for a day through the requests", async () => {
    const { releases, calls } = setup();
    await releases.press({ action: "connect-not-now", id: "o/new" });
    expect(calls).toEqual(["connect-not-now o/new"]);
  });
});
