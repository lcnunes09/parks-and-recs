import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { ApprovalLedger } from "./approval.ts";
import { FakeGitHub } from "./fake-github.ts";
import { ReleaseHistory } from "./history.ts";
import { InstallWatch, type InstallRead } from "./install-watch.ts";
import { ReleaseDesk } from "./release-desk.ts";
import { ReleaseDoor } from "./release-door.ts";
import { parseReleasePress, Releases } from "./releases.ts";

const MIN = 60_000;

function setup() {
  const clock = { now: Date.parse("2026-12-20T10:00:00Z") };
  const github = new FakeGitHub();
  const bus = new InProcessEventBus<OfficeMessage>();
  const seen: OfficeMessage[] = [];
  bus.subscribe((message) => seen.push(message));
  const ledger = new ApprovalLedger(() => clock.now);
  const history = ReleaseHistory.open(new Database(":memory:"), () => clock.now);
  const door = new ReleaseDoor({ github, ledger, history, allowList: ["o/r"] });
  const reads: string[] = [];
  const answer: { value: InstallRead } = { value: { assets: [] } };
  const installs = new InstallWatch({
    read: (repo, tag) => {
      reads.push(`${repo} ${tag}`);
      return Promise.resolve(answer.value);
    },
    now: () => clock.now,
    installedVersion: () => null,
    changed: () => {
      bus.publish({ kind: "releases_changed" });
    },
  });
  const releases = new Releases({
    desk: new ReleaseDesk({ door, ledger, newId: () => "r1" }),
    history,
    bus,
    projects: ["o/r"],
    installs,
    now: () => clock.now,
  });
  return { releases, installs, clock, reads, answer, seen };
}

async function publish(s: ReturnType<typeof setup>) {
  const entry = await s.releases.request({ repo: "o/r" });
  await s.releases.press({ action: "release", id: entry.id });
  return entry;
}

describe("the install status on the done card and the Releases table", () => {
  it("starts looking when a release is published, and the done card carries the status", async () => {
    const s = setup();
    const entry = await publish(s);
    await s.releases.installTick();

    const done = s.releases.view().done[0];
    expect(done?.install).toMatchObject({ tag: entry.version, status: "building", watching: true });
    expect(s.reads).toEqual([`o/r ${entry.version}`]);
  });

  it("the table row for the project reads the very same status as the card", async () => {
    const s = setup();
    await publish(s);
    await s.releases.installTick();

    const view = s.releases.view();
    expect(view.installs["o/r"]).toEqual(view.done[0]?.install);
  });

  it("turns ready by itself when the files arrive, and tells the windows", async () => {
    const s = setup();
    const entry = await publish(s);
    await s.releases.installTick();
    s.seen.length = 0;
    s.answer.value = {
      assets: [
        { name: `parks-and-recs-${entry.version}.tgz`, state: "uploaded" },
        { name: `parks-and-recs-${entry.version}.tgz.sha256`, state: "uploaded" },
      ],
    };
    s.clock.now += 30_000;
    await s.releases.installTick();

    expect(s.releases.view().done[0]?.install?.status).toBe("ready");
    expect(s.seen).toContainEqual({ kind: "releases_changed" });
  });

  it("is quiet: nothing is added to the open or held cards, and a stopped card has no install block", async () => {
    const s = setup();
    await publish(s);
    await s.releases.installTick();
    s.clock.now += 25 * MIN;
    await s.releases.installTick();

    const view = s.releases.view();
    expect(view.installs["o/r"]?.status).toBe("missing");
    expect(view.open).toEqual([]);
    expect(view.held).toEqual([]);
    expect(view.asked).toEqual([]);
  });

  it("Check again by the owner's press reads once, for the card's id or the project's name", async () => {
    const s = setup();
    const entry = await publish(s);
    await s.releases.installTick();
    s.clock.now += 21 * MIN;
    s.reads.length = 0;

    await s.releases.press({ action: "check-install", id: entry.id });
    expect(s.reads).toHaveLength(1);
    await s.releases.press({ action: "check-install", id: "o/r" });
    expect(s.reads).toHaveLength(2);
  });

  it("a press for something unknown does nothing", async () => {
    const s = setup();
    await publish(s);
    s.clock.now += 21 * MIN;
    s.reads.length = 0;
    await s.releases.press({ action: "check-install", id: "nope" });
    await s.releases.press({ action: "check-install", id: "x/y" });
    expect(s.reads).toEqual([]);
  });

  it("carries this computer's own name for the 'Installed on' line, and leaves it out when there is none", () => {
    const github = new FakeGitHub();
    const ledger = new ApprovalLedger(() => 1);
    const history = ReleaseHistory.open(new Database(":memory:"), () => 1);
    const door = new ReleaseDoor({ github, ledger, history, allowList: ["o/r"] });
    const make = (computerName?: string) =>
      new Releases({
        desk: new ReleaseDesk({ door, ledger, newId: () => "r1" }),
        history,
        bus: new InProcessEventBus<OfficeMessage>(),
        projects: ["o/r"],
        ...(computerName === undefined ? {} : { computerName }),
      });
    expect(make("Home-PC").view().computerName).toBe("Home-PC");
    expect(make().view()).not.toHaveProperty("computerName");
  });

  it("works with no install watch at all (no key, no door): the view has no installs", () => {
    const github = new FakeGitHub();
    const ledger = new ApprovalLedger(() => 1);
    const history = ReleaseHistory.open(new Database(":memory:"), () => 1);
    const door = new ReleaseDoor({ github, ledger, history, allowList: ["o/r"] });
    const releases = new Releases({
      desk: new ReleaseDesk({ door, ledger, newId: () => "r1" }),
      history,
      bus: new InProcessEventBus<OfficeMessage>(),
      projects: ["o/r"],
    });
    expect(releases.view().installs).toEqual({});
  });

  it("looks again after a restart for a release the history says went out a few minutes before", async () => {
    const s = setup();
    s.releases.writeHistory({ action: "publish", repo: "o/r", version: "v1.5.0", result: "published" });
    s.clock.now += 5 * MIN;
    await s.releases.installTick();
    expect(s.reads).toEqual(["o/r v1.5.0"]);
  });

  it("ignores a release published long ago, and makes no calls", async () => {
    const s = setup();
    s.releases.writeHistory({ action: "publish", repo: "o/r", version: "v1.5.0", result: "published" });
    s.clock.now += 60 * MIN;
    await s.releases.installTick();
    expect(s.reads).toEqual([]);
    expect(s.releases.view().installs).toEqual({});
  });

  it("the newest published release of a project is the one looked at", async () => {
    const s = setup();
    s.releases.writeHistory({ action: "publish", repo: "o/r", version: "v1.4.0", result: "published" });
    s.releases.writeHistory({ action: "publish", repo: "o/r", version: "v1.5.0", result: "published" });
    await s.releases.installTick();
    expect(s.reads).toEqual(["o/r v1.5.0"]);
  });
});

describe("parseReleasePress: check-install", () => {
  it("accepts an id (a card's, or a project's name) and nothing extra", () => {
    expect(parseReleasePress({ type: "release", action: "check-install", id: "abc" })).toEqual({
      action: "check-install",
      id: "abc",
    });
    expect(parseReleasePress({ type: "release", action: "check-install", id: "" })).toBeUndefined();
    expect(parseReleasePress({ type: "release", action: "check-install" })).toBeUndefined();
    expect(
      parseReleasePress({ type: "release", action: "check-install", id: "x".repeat(65) }),
    ).toBeUndefined();
  });
});
