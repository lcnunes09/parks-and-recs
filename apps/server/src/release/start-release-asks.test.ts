import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { ApprovalLedger } from "./approval.ts";
import { FakeGitHub } from "./fake-github.ts";
import { ReleaseHistory } from "./history.ts";
import { ReleaseDesk } from "./release-desk.ts";
import { ReleaseDoor } from "./release-door.ts";
import { Releases } from "./releases.ts";
import { startReleaseAsks } from "./start-release-asks.ts";

const NOW = Date.parse("2026-12-20T12:00:00Z");
const KEY = "c".repeat(43);

function setup(thread: { project: string; role?: string; lastEventAt: number } | undefined) {
  const github = new FakeGitHub();
  const db = new Database(":memory:");
  const bus = new InProcessEventBus<OfficeMessage>();
  const ledger = new ApprovalLedger(() => NOW);
  const history = ReleaseHistory.open(db, () => NOW);
  const door = new ReleaseDoor({ github, ledger, history, allowList: ["o/r"] });
  let n = 0;
  const releases = new Releases({
    desk: new ReleaseDesk({ door, ledger, newId: () => `r${String((n += 1))}` }),
    history,
    bus,
    projects: ["o/r"],
  });
  const puts: { url: string; body: unknown; auth: string }[] = [];
  const waiting = {
    seq: 1,
    id: "a".repeat(32),
    status: "waiting",
    at: NOW - 60_000,
    request: { repo: "o/r", sessionId: "s-1", role: "release keeper", line: "ready when you are" },
  };
  const doFetch = (url: string, init?: RequestInit) => {
    if (init?.method === "PUT") {
      puts.push({
        url,
        body: JSON.parse(init.body as string),
        auth: (init.headers as Record<string, string>).authorization ?? "",
      });
      return Promise.resolve(new Response("", { status: 200 }));
    }
    return Promise.resolve(new Response(JSON.stringify({ requests: [waiting] }), { status: 200 }));
  };
  const started = startReleaseAsks({
    releases,
    db,
    relay: { url: "https://relay.example", readKey: "r".repeat(43) },
    computerKey: KEY,
    threadFacts: () => thread,
    now: () => NOW,
    say: () => undefined,
    doFetch,
  });
  return { started, releases, github, puts, db };
}

describe("the office picks up a release request (end to end, with a pretend relay and GitHub)", () => {
  it("opens the card with who asked, tells the relay, and publishes nothing", async () => {
    const { started, releases, github, puts } = setup({
      project: "r",
      role: "release-keeper",
      lastEventAt: NOW - 1_000,
    });

    await started.pollOnce();

    expect(releases.view().open).toHaveLength(1);
    expect(releases.view().open[0]?.askedBy).toMatchObject({
      thread: "s-1",
      recognised: true,
      line: "ready when you are",
    });
    expect(puts).toEqual([
      {
        url: `https://relay.example/release-requests/${"a".repeat(32)}`,
        body: { status: "card-open" },
        auth: `Bearer ${KEY}`,
      },
    ]);
    expect(github.published).toEqual([]);
    started.stop();
  });

  it("holds an unknown asker in the list, opens no card, and opens it anyway only on the owner's press", async () => {
    const { started, releases, github } = setup(undefined);

    await started.pollOnce();
    expect(releases.view().open).toEqual([]);
    expect(releases.view().asked).toHaveLength(1);

    await releases.press({ action: "open-anyway", id: "a".repeat(32) });
    expect(releases.view().open[0]?.askedBy?.recognised).toBe(false);
    expect(releases.view().asked).toEqual([]);
    expect(github.published).toEqual([]);
    started.stop();
  });

  it("tells the relay when the owner presses Release, with the public link only", async () => {
    const { started, releases, puts } = setup({ project: "r", role: "release-keeper", lastEventAt: NOW });
    await started.pollOnce();

    await releases.press({ action: "release", id: "r1" });

    expect(puts.at(-1)?.body).toEqual({
      status: "released",
      link: "https://github.com/o/r/releases/tag/v1.1.0",
    });
    started.stop();
  });

  it("opens a request only once, even when the relay lists it again and again", async () => {
    const { started, releases } = setup({ project: "r", role: "release-keeper", lastEventAt: NOW });
    await started.pollOnce();
    await started.pollOnce();
    expect(releases.view().open).toHaveLength(1);
    started.stop();
  });
});
