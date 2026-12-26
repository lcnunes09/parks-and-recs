import { describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { ConnectionSettings } from "./connection-settings.ts";
import type { ComputerScan } from "./computer-scan.ts";
import { SqliteEnvironmentBook } from "./sqlite-environment-book.ts";

const NOW = Date.UTC(2026, 11, 20, 12, 0);
const DAY = 86_400_000;

function setup(
  sessions: {
    project: string;
    runsIn?: string;
    cloudEnv?: string;
    lastEventAt: number;
    chat?: boolean;
  }[] = [],
  scan?: (reported: readonly string[]) => Promise<ComputerScan>,
  clock: { now: () => Date } = { now: () => new Date(NOW) },
) {
  const bus = new InProcessEventBus<OfficeMessage>();
  const messages: OfficeMessage[] = [];
  bus.subscribe((m) => messages.push(m));
  const book = SqliteEnvironmentBook.open(":memory:");
  const settings = new ConnectionSettings({
    book,
    bus,
    clock,
    sessions: () => sessions,
    setupLine: () => "SIGNED-LINE",
    ...(scan === undefined ? {} : { scan }),
  });
  return { settings, messages, sessions, book };
}

describe("the Connections the office keeps (connect-every-project)", () => {
  it("counts the cloud threads heard in the last hour by project, and says why some are not drawn", () => {
    const { settings } = setup([
      { project: "other-app", runsIn: "cloud", lastEventAt: NOW - 60_000 },
      { project: "other-app", runsIn: "cloud", lastEventAt: NOW - 40 * 60_000 },
      { project: "other-app", runsIn: "cloud", chat: true, lastEventAt: NOW - 60_000 },
      { project: "mine", runsIn: "local", lastEventAt: NOW - 60_000 },
    ]);
    expect(settings.view().hearing).toEqual({
      heard: 3,
      hidden: { quiet: 1, chat: 1 },
      projects: [{ project: "other-app", heard: 3, hidden: 2 }],
      silent: [],
    });
  });

  it("lists a project with cloud threads heard before but none in the last hour as silent", () => {
    const { settings } = setup([{ project: "next-game", runsIn: "cloud", lastEventAt: NOW - 7 * 3_600_000 }]);
    expect(settings.view().hearing?.silent).toEqual([
      { project: "next-game", lastHeardAt: NOW - 7 * 3_600_000 },
    ]);
  });

  it("is calm and empty when nothing is named and no cloud thread has reported", () => {
    const { settings } = setup();
    expect(settings.view()).toMatchObject({ rows: [], notConnectedCount: 0, everythingConnected: true });
  });

  it("lists an environment seen reporting as not on your list, and never adds it by itself", () => {
    const { settings, book } = setup([
      { project: "hub", runsIn: "cloud", cloudEnv: "lab-env", lastEventAt: NOW - 1000 },
    ]);
    const row = settings.view().rows.find((r) => r.label === "lab-env");
    expect(row).toMatchObject({ state: "not-on-list", canAdd: true });
    expect(book.load()).toEqual([]);
  });

  it("puts it on your list when you add it, tells every window, and keeps it across a restart", () => {
    const { settings, messages, book } = setup([
      { project: "hub", runsIn: "cloud", cloudEnv: "lab-env", lastEventAt: NOW - 1000 },
    ]);
    expect(settings.addEnvironment("lab-env")).toEqual({ ok: true });
    expect(settings.view().rows.find((r) => r.label === "lab-env")?.state).toBe("connected");
    expect(messages).toContainEqual({ kind: "connections_changed" });
    expect(book.load()).toEqual(["lab-env"]);
  });

  it("calls a named environment silent after three days, and never heard when it never reported, with the signed line", () => {
    const { settings } = setup([
      { project: "hub", runsIn: "cloud", cloudEnv: "Old", lastEventAt: NOW - 4 * DAY },
    ]);
    settings.addEnvironment("Old");
    settings.addEnvironment("Never");
    const rows = settings.view().rows;
    expect(rows.find((r) => r.label === "Old")).toMatchObject({
      state: "silent",
      fix: { text: "SIGNED-LINE" },
    });
    expect(rows.find((r) => r.label === "Never")).toMatchObject({ state: "never-heard" });
    expect(settings.view().notConnectedCount).toBe(2);
  });

  it("offers the standing rules for each cloud project heard from", () => {
    const { settings } = setup([{ project: "hub-site", runsIn: "cloud", lastEventAt: NOW }]);
    expect(settings.view().rows.find((r) => r.kind === "cloud-project")?.label).toBe("hub-site");
  });

  it("refuses names that are not plain, and keeps at most twenty", () => {
    const { settings } = setup();
    expect(settings.addEnvironment("")).toEqual({ ok: false, reason: "invalid" });
    expect(settings.addEnvironment("bad name; rm -rf")).toEqual({ ok: false, reason: "invalid" });
    expect(settings.addEnvironment("x".repeat(80))).toEqual({ ok: false, reason: "invalid" });
    for (let i = 0; i < 20; i += 1) expect(settings.addEnvironment(`env-${String(i)}`)).toEqual({ ok: true });
    expect(settings.addEnvironment("one-more")).toEqual({ ok: false, reason: "full" });
  });

  it("adding a name twice changes nothing and tells nobody twice", () => {
    const { settings, messages } = setup();
    settings.addEnvironment("Default");
    const before = messages.length;
    expect(settings.addEnvironment("Default")).toEqual({ ok: true });
    expect(messages).toHaveLength(before);
  });

  it("tells windows on refresh only when what they would see changed", () => {
    const { settings, messages, sessions } = setup();
    settings.refresh();
    expect(messages).toHaveLength(0);
    sessions.push({ project: "hub", runsIn: "cloud", cloudEnv: "lab-env", lastEventAt: NOW });
    settings.refresh();
    expect(messages).toEqual([{ kind: "connections_changed" }]);
    settings.refresh();
    expect(messages).toHaveLength(1);
  });

  describe("this computer's own checks", () => {
    const scan: ComputerScan = {
      computerApps: [
        { name: "Claude in the terminal", connected: true },
        { name: "Claude desktop app (Windows)", connected: false, settingsFolderFound: false },
      ],
      localProjects: [
        { name: "hub-site", lastUsed: NOW - 1000 },
        { name: "notes", lastUsed: NOW - 2000 },
        { name: "parks-and-recs", lastUsed: NOW },
      ],
      hooksOffProjects: ["notes"],
    };
    /** Lets the scan that was started finish (it runs apart from the office, so it answers a moment later). */
    const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 5));

    it("shows the apps, the projects that never reported and the project with hooks off", async () => {
      const { settings } = setup([{ project: "parks-and-recs", lastEventAt: NOW - 1000 }], () =>
        Promise.resolve(scan),
      );
      settings.view();
      await settle();
      const rows = settings.view().rows;
      expect(rows.find((r) => r.label === "Claude in the terminal")?.state).toBe("connected");
      expect(rows.find((r) => r.label === "Claude desktop app (Windows)")).toMatchObject({
        state: "not-connected",
        reason: "windows-no-folder",
      });
      expect(rows.find((r) => r.label === "hub-site")).toMatchObject({ reason: "never-reported" });
      expect(rows.find((r) => r.label === "notes")).toMatchObject({ reason: "hooks-off-in-project" });
      expect(rows.some((r) => r.label === "parks-and-recs" && r.kind === "project")).toBe(false);
    });

    it("never waits for the disk: the view answers at once and the scan is told to every window when done", async () => {
      const { settings, messages } = setup([], () => Promise.resolve(scan));
      // Nothing is known about this computer yet, and the office did not wait to find out.
      expect(settings.view().rows.find((r) => r.label === "hub-site")).toBeUndefined();
      await settle();
      expect(messages).toContainEqual({ kind: "connections_changed" });
      expect(settings.view().rows.find((r) => r.label === "hub-site")).toBeDefined();
    });

    it("hands the scan the projects this computer has reported, by name", async () => {
      let seen: readonly string[] = [];
      const { settings } = setup(
        [
          { project: "parks-and-recs", lastEventAt: NOW },
          { project: "hub", runsIn: "cloud", lastEventAt: NOW },
        ],
        (reported) => {
          seen = reported;
          return Promise.resolve(scan);
        },
      );
      settings.view();
      await settle();
      // A cloud thread is not a folder on this computer, so only this computer's own projects are handed over.
      expect(seen).toEqual(["parks-and-recs"]);
    });

    it("does not look at the disk more than once in half a minute, never twice at the same time", async () => {
      let calls = 0;
      let now = NOW;
      let finish: (() => void) | undefined;
      const { settings } = setup(
        [],
        () => {
          calls += 1;
          return new Promise<ComputerScan>((resolve) => {
            finish = () => {
              resolve(scan);
            };
          });
        },
        { now: () => new Date(now) },
      );
      settings.view();
      settings.view();
      expect(calls).toBe(1);
      now += 40_000;
      settings.view(); // the first look is still running: no second one starts beside it
      expect(calls).toBe(1);
      finish?.();
      await settle();
      settings.view();
      expect(calls).toBe(1); // finished just now, so it is fresh
      now += 31_000;
      settings.view();
      expect(calls).toBe(2);
    });

    it("says it is still checking this computer until the first look has answered, never 'all connected'", async () => {
      const { settings } = setup([], () => Promise.resolve(scan));
      expect(settings.view().thisComputer).toBe("checking");
      await settle();
      expect(settings.view().thisComputer).toBeUndefined();
    });

    it("says this computer could not be checked when looks keep failing and none ever answered", async () => {
      const { settings } = setup([], () => Promise.reject(new Error("disk")));
      expect(settings.view().thisComputer).toBe("checking");
      await settle();
      expect(settings.view().thisComputer).toBe("unreadable");
    });

    it("never says anything about this computer when the office has no scan to run (tests, no disk)", () => {
      const { settings } = setup([]);
      expect(settings.view().thisComputer).toBeUndefined();
    });

    it("waits half a minute after a slow look fails before trying again, so a hung disk does not run back to back", async () => {
      let calls = 0;
      let now = NOW;
      let failNow: (() => void) | undefined;
      const { settings } = setup(
        [],
        () => {
          calls += 1;
          return new Promise<ComputerScan>((_resolve, reject) => {
            failNow = () => {
              reject(new Error("took too long"));
            };
          });
        },
        { now: () => new Date(now) },
      );
      settings.view();
      expect(calls).toBe(1);
      now += 120_000; // the look hung for two minutes before it was given up on
      failNow?.();
      await settle();
      expect(calls).toBe(1); // the failure itself must not start the next look
      now += 10_000;
      settings.view();
      expect(calls).toBe(1);
      now += 25_000;
      settings.view();
      expect(calls).toBe(2);
    });

    it("still answers when the scan fails, keeps what it knew, and tries again later", async () => {
      let fail = false;
      let now = NOW;
      const { settings } = setup(
        [],
        () => (fail ? Promise.reject(new Error("disk")) : Promise.resolve(scan)),
        { now: () => new Date(now) },
      );
      settings.view();
      await settle();
      fail = true;
      now += 31_000;
      expect(settings.view().rows.find((r) => r.label === "hub-site")).toBeDefined();
      await settle();
      expect(settings.view().rows.find((r) => r.label === "hub-site")).toBeDefined();
      fail = false;
      now += 31_000;
      settings.view();
      await settle();
      expect(settings.view().rows.find((r) => r.label === "hub-site")).toBeDefined();
    });
  });
});
