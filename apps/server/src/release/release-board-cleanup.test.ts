import Database from "better-sqlite3";
import { describe, expect, it, vi } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { ApprovalLedger } from "./approval.ts";
import { FakeGitHub } from "./fake-github.ts";
import { ReleaseHistory } from "./history.ts";
import { InstallWatch } from "./install-watch.ts";
import { ReleaseDesk } from "./release-desk.ts";
import { ReleaseDoor } from "./release-door.ts";
import { Releases, parseReleasePress } from "./releases.ts";

const NOW = Date.parse("2026-12-20T10:00:00Z");
const clock = { now: NOW };

function setup() {
  clock.now = NOW;
  const github = new FakeGitHub();
  const bus = new InProcessEventBus<OfficeMessage>();
  const seen: OfficeMessage[] = [];
  bus.subscribe((message) => seen.push(message));
  const ledger = new ApprovalLedger(() => NOW);
  const history = ReleaseHistory.open(new Database(":memory:"), () => NOW);
  const door = new ReleaseDoor({ github, ledger, history, allowList: ["o/r", "o/other"] });
  let n = 0;
  const installs = new InstallWatch({
    read: () => Promise.resolve({ assets: [] }),
    now: () => NOW,
    installedVersion: () => null,
    changed: () => {
      /* nothing to tell */
    },
  });
  const releases = new Releases({
    desk: new ReleaseDesk({ door, ledger, newId: () => `r${String((n += 1))}` }),
    history,
    bus,
    projects: ["o/r", "o/other"],
    installs,
    now: () => clock.now,
  });
  /** A release that went out some other way (a pull request, another computer, by hand). */
  const publishedElsewhere = (repo: string, version: string): void => {
    history.add({
      action: "publish",
      repo,
      version,
      result: "published",
      link: `https://github.com/${repo}/releases/tag/${version}`,
    });
  };
  return { releases, history, publishedElsewhere, seen };
}

describe("the Latest release block", () => {
  it("is there for a project that published, with the version, the time and the link", () => {
    const { releases, publishedElsewhere } = setup();
    publishedElsewhere("o/r", "v1.0.0");
    publishedElsewhere("o/r", "v1.2.0");
    const { latest } = releases.view();
    expect(latest["o/r"]).toMatchObject({
      version: "v1.2.0",
      at: NOW,
      link: "https://github.com/o/r/releases/tag/v1.2.0",
    });
  });

  it("is left out for a project with no release yet, and each project has its own", () => {
    const { releases, publishedElsewhere } = setup();
    publishedElsewhere("o/other", "v0.3.1");
    const { latest } = releases.view();
    expect(Object.keys(latest)).toEqual(["o/other"]);
  });

  it("carries the install line of that same release, and no line for an older tag", async () => {
    const { releases, publishedElsewhere } = setup();
    publishedElsewhere("o/r", "v1.2.0");
    await releases.installTick();
    expect(releases.view().latest["o/r"]?.install).toMatchObject({ tag: "v1.2.0", status: "building" });
  });
});

describe("Held lists only versions that can still be released", () => {
  async function holdVersion(s: ReturnType<typeof setup>, version: string) {
    const card = await s.releases.request({ repo: "o/r", version });
    await s.releases.press({ action: "not-now", id: card.id });
    return card;
  }

  it("keeps a held version that is newer than the latest", async () => {
    const s = setup();
    s.publishedElsewhere("o/r", "v1.0.0");
    const card = await holdVersion(s, "v1.3.0");
    expect(s.releases.view().held.map((e) => e.id)).toEqual([card.id]);
  });

  it("drops a held version that went out another way, quietly", async () => {
    const s = setup();
    await holdVersion(s, "v1.3.0");
    s.seen.length = 0;
    s.publishedElsewhere("o/r", "v1.3.0");
    expect(s.releases.view().held).toEqual([]);
    expect(s.releases.view().history.some((row) => row.reason !== undefined)).toBe(false);
  });

  it("drops a held version that is older than the latest", async () => {
    const s = setup();
    await holdVersion(s, "v1.1.0");
    s.publishedElsewhere("o/r", "v1.2.0");
    expect(s.releases.view().held).toEqual([]);
  });

  it("filters nothing when the record cannot be read", async () => {
    const s = setup();
    await holdVersion(s, "v1.1.0");
    s.publishedElsewhere("o/r", "v1.2.0");
    vi.spyOn(s.history, "published").mockImplementation(() => {
      throw new Error("no record");
    });
    const view = s.releases.view();
    expect(view.held).toHaveLength(1);
    expect(view.latest).toEqual({});
  });
});

describe("a Release card for a version that exists", () => {
  it("is marked settled with the publish time and the link, and the buttons' work is refused", async () => {
    const s = setup();
    const card = await s.releases.request({ repo: "o/r", version: "v1.3.0" });
    s.publishedElsewhere("o/r", "v1.3.0");
    const open = s.releases.view().open.find((e) => e.id === card.id);
    expect(open?.settled).toEqual({
      at: NOW,
      link: "https://github.com/o/r/releases/tag/v1.3.0",
    });
    // Release on a settled card publishes nothing.
    await s.releases.press({ action: "release", id: card.id });
    expect(s.releases.view().done).toEqual([]);
  });

  it("stays as it is for a newer version", async () => {
    const s = setup();
    const card = await s.releases.request({ repo: "o/r", version: "v1.5.0" });
    s.publishedElsewhere("o/r", "v1.3.0");
    expect(s.releases.view().open.find((e) => e.id === card.id)?.settled).toBeUndefined();
  });

  it("stays as it is when the record cannot be read", async () => {
    const s = setup();
    const card = await s.releases.request({ repo: "o/r", version: "v1.3.0" });
    s.publishedElsewhere("o/r", "v1.3.0");
    vi.spyOn(s.history, "published").mockImplementation(() => {
      throw new Error("no record");
    });
    expect(s.releases.view().open.find((e) => e.id === card.id)?.settled).toBeUndefined();
  });

  it("closes when the window asks, once, however many windows ask", async () => {
    const s = setup();
    const card = await s.releases.request({ repo: "o/r", version: "v1.3.0" });
    s.publishedElsewhere("o/r", "v1.3.0");
    await s.releases.press({ action: "close-settled", id: card.id });
    await s.releases.press({ action: "close-settled", id: card.id });
    const view = s.releases.view();
    expect([...view.open, ...view.held, ...view.done]).toEqual([]);
  });

  it("never closes a card that is not settled", async () => {
    const s = setup();
    const card = await s.releases.request({ repo: "o/r", version: "v1.5.0" });
    await s.releases.press({ action: "close-settled", id: card.id });
    expect(s.releases.view().open).toHaveLength(1);
  });

  it("reads close-settled from a window with only an id", () => {
    expect(parseReleasePress({ type: "release", action: "close-settled", id: "r1" })).toEqual({
      action: "close-settled",
      id: "r1",
    });
  });
});

describe("a settled card nobody opens", () => {
  it("is taken off the desk by the office itself after a short grace, and not before", async () => {
    const s = setup();
    const card = await s.releases.request({ repo: "o/r", version: "v1.3.0" });
    s.publishedElsewhere("o/r", "v1.3.0");
    await s.releases.expireHeldAsks();
    expect(s.releases.view().open).toHaveLength(1);
    clock.now += 59_000;
    await s.releases.expireHeldAsks();
    expect(s.releases.view().open).toHaveLength(1);
    clock.now += 2_000;
    await s.releases.expireHeldAsks();
    expect(s.releases.view().open.some((e) => e.id === card.id)).toBe(false);
  });

  it("never takes away a card that is not settled", async () => {
    const s = setup();
    await s.releases.request({ repo: "o/r", version: "v1.5.0" });
    clock.now += 10 * 60_000;
    await s.releases.expireHeldAsks();
    expect(s.releases.view().open).toHaveLength(1);
  });
});

describe("asking the office whether a version is out", () => {
  it("answers from the record alone, and says no when the record cannot be read", () => {
    const s = setup();
    s.publishedElsewhere("o/r", "v1.2.0");
    expect(s.releases.isSettled("o/r", "v1.1.0")).toBe(true);
    expect(s.releases.isSettled("o/r", "v1.3.0")).toBe(false);
    expect(s.releases.isSettled("o/other", "v0.1.0")).toBe(false);
    vi.spyOn(s.history, "published").mockImplementation(() => {
      throw new Error("no record");
    });
    expect(s.releases.isSettled("o/r", "v1.1.0")).toBe(false);
  });

  it("closing a card that is not on the desk does nothing", async () => {
    const s = setup();
    await s.releases.press({ action: "close-settled", id: "nope" });
    expect(s.releases.view().open).toEqual([]);
  });
});
