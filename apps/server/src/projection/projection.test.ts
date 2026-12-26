import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import type { AgentDisplayState, Roster } from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { SqliteEventLog } from "../event-log/sqlite-event-log.ts";
import { recordActivity } from "../record-activity.ts";
import { MINUTE, makeEvent, manualClock, SECOND, T0, testRoster } from "../test-support/events.ts";
import { ReleaseHistory } from "../release/history.ts";
import { OfficeProjection } from "./office-projection.ts";

/** The same team, with the builder as the main-session agent (Sam's stand-in), so cloud work has a desk. */
const withMainSession: Roster = {
  agents: () => testRoster.agents().map((a) => (a.id === "builder" ? { ...a, kind: "main-session" } : a)),
};

function setup(roster: Roster = testRoster) {
  const log = SqliteEventLog.open(":memory:");
  const bus = new InProcessEventBus<OfficeMessage>();
  const clock = manualClock();
  const changes: AgentDisplayState[] = [];
  bus.subscribe((m) => {
    if (m.kind === "agent_changed") changes.push(m.agent);
  });
  const record = recordActivity({ log, bus, clock });
  const projection = new OfficeProjection({ log, bus, clock, roster });
  return { log, bus, clock, changes, record, projection };
}

const stateOf = (agents: readonly AgentDisplayState[], id: string) => agents.find((a) => a.agentId === id);

describe("OfficeProjection", () => {
  it("starts from the recorded history (a restart remembers the office)", () => {
    const { log, record, clock } = setup();
    record(makeEvent("approval_requested"));
    clock.advance(10 * MINUTE);

    // A brand-new projection over the same history, as after a restart. "blocked" = waiting for approval.
    const restarted = new OfficeProjection({ log, bus: new InProcessEventBus(), clock, roster: testRoster });
    restarted.start();

    expect(stateOf(restarted.snapshot(), "builder")?.state).toBe("blocked");
  });

  it("shows the topic of your prompt, but never writes it into the saved history", () => {
    const { log, record, projection } = setup();
    projection.start();

    record(makeEvent("prompt_received", { topic: "Fix the sofa", model: "claude-opus-5" }));

    expect(stateOf(projection.snapshot(), "builder")?.topic).toBe("Fix the sofa");
    const saved = [...log.replay()];
    expect(saved).toHaveLength(1);
    expect(saved[0]).not.toHaveProperty("topic");
    expect(saved[0]?.model).toBe("claude-opus-5");
  });

  it("Gone quiet: cloud work silent for 30 minutes stops keeping its teammate busy", () => {
    const { record, projection, changes, clock } = setup(withMainSession);
    projection.start();
    // A note from an older cloud reporter counts as the main-session agent's work, at its own desk.
    record(makeEvent("prompt_received", { agentId: "cloud:abc12345", runsIn: "cloud" }));
    expect(stateOf(projection.snapshot(), "builder")?.state).toBe("thinking");
    expect(stateOf(projection.snapshot(), "cloud:abc12345")).toBeUndefined();

    clock.advance(30 * MINUTE);
    projection.refresh();

    expect(changes.at(-1)).toMatchObject({ agentId: "builder", state: "idle" });
  });

  it("publishes only the agents whose state changed", () => {
    const { record, projection, changes } = setup();
    projection.start();

    record(makeEvent("tool_started", { tool: "Bash", at: T0 + SECOND }));

    expect(changes).toEqual([
      {
        agentId: "builder",
        state: "calling_tool",
        project: "parks-and-recs",
        tool: "Bash",
        since: T0 + SECOND,
        sessionSince: T0 + SECOND,
        lastHeardAt: T0 + SECOND,
      },
    ]);
  });

  it("a note that changes nothing else still updates when the agent was last heard from", () => {
    const { record, projection, changes } = setup();
    projection.start();
    record(makeEvent("prompt_received"));
    changes.length = 0;

    record(makeEvent("tool_finished", { at: T0 + SECOND }));

    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({
      agentId: "builder",
      state: "thinking",
      since: T0,
      lastHeardAt: T0 + SECOND,
    });
  });

  it("does not publish again for a duplicate note", () => {
    const { record, projection, changes } = setup();
    projection.start();
    const event = makeEvent("prompt_received");

    expect(record(event)).toBe("recorded");
    expect(record(event)).toBe("duplicate");
    expect(changes).toHaveLength(1);
  });

  it("turns a quiet agent idle on refresh, without a new note", () => {
    const { record, projection, changes, clock } = setup();
    projection.start();
    record(makeEvent("prompt_received"));
    changes.length = 0;

    clock.advance(5 * MINUTE);
    projection.refresh();

    expect(changes).toMatchObject([{ agentId: "builder", state: "idle", project: "parks-and-recs" }]);
  });

  it("stops following new notes after stop", () => {
    const { record, projection, changes } = setup();
    projection.start();
    projection.stop();

    record(makeEvent("prompt_received"));

    expect(changes).toEqual([]);
  });

  it("tells windows when an extra teammate leaves", () => {
    const { record, projection, changes, clock } = setup(withMainSession);
    projection.start();
    // The test team has few Claude teammates, so keep adding threads until one needs an extra.
    for (let i = 0; i < 6; i += 1) {
      record(makeEvent("prompt_received", { agentId: "builder", sessionId: `thread-${String(i)}` }));
    }
    const extra = projection.snapshot().find((a) => a.extra !== undefined);
    expect(extra).toBeDefined();

    clock.advance(31 * MINUTE);
    projection.refresh();

    expect(projection.snapshot().some((a) => a.extra !== undefined)).toBe(false);
    expect(changes).toContainEqual({ agentId: extra?.agentId, state: "idle" });
  });

  describe("projects the office has heard of (tidy-office-panels)", () => {
    const DAY = 24 * 60 * MINUTE;
    const projectMessages = (bus: InProcessEventBus<OfficeMessage>) => {
      const sent: (readonly { name: string; lastNoteAt: number }[])[] = [];
      bus.subscribe((m) => {
        if (m.kind === "projects_changed") sent.push(m.projects);
      });
      return sent;
    };

    it("lists a project after its first note, and again after a restart", () => {
      const { log, record, projection, clock } = setup();
      projection.start();
      record(makeEvent("tool_started", { project: "parks-and-recs" }));

      expect(projection.projects().map((p) => p.name)).toEqual(["parks-and-recs"]);

      const restarted = new OfficeProjection({
        log,
        bus: new InProcessEventBus(),
        clock,
        roster: testRoster,
      });
      restarted.start();
      expect(restarted.projects().map((p) => p.name)).toEqual(["parks-and-recs"]);
    });

    it("tells windows when a new project appears, not on every note in a project they already have", () => {
      const { bus, record, projection, clock } = setup();
      const sent = projectMessages(bus);
      projection.start();

      record(makeEvent("tool_started", { project: "website", at: clock.now().getTime() }));
      record(makeEvent("tool_finished", { project: "website", at: clock.now().getTime() }));
      record(makeEvent("tool_started", { project: "website", at: clock.now().getTime() }));

      expect(sent).toHaveLength(1);
      expect(sent[0]?.map((p) => p.name)).toEqual(["website"]);
    });

    it("tells windows when a project's last note is a minute newer than they were told", () => {
      const { bus, record, projection, clock } = setup();
      const sent = projectMessages(bus);
      projection.start();
      record(makeEvent("tool_started", { project: "website", at: clock.now().getTime() }));

      clock.advance(2 * MINUTE);
      record(makeEvent("tool_started", { project: "website", at: clock.now().getTime() }));

      expect(sent).toHaveLength(2);
    });

    it("drops a project after 30 quiet days and tells windows", () => {
      const { bus, record, projection, clock } = setup();
      const sent = projectMessages(bus);
      projection.start();
      record(makeEvent("tool_started", { project: "budget-app", at: clock.now().getTime() }));

      clock.advance(31 * DAY);
      projection.refresh();

      expect(projection.projects()).toEqual([]);
      expect(sent.at(-1)).toEqual([]);
    });
  });
});

describe("OfficeProjection: features (work-pipeline)", () => {
  const spec = { workKind: "spec" as const, feature: "x" };

  it("keeps the board and tells windows when a feature moves or waits", () => {
    const { record, projection, bus, clock } = setup();
    const boards: unknown[] = [];
    bus.subscribe((m) => {
      if (m.kind === "features_changed") boards.push(m.features);
    });
    projection.start();

    record(makeEvent("prompt_received", spec));
    expect(projection.features()[0]).toMatchObject({ name: "x", stage: "spec", working: ["builder"] });

    record(makeEvent("session_finished", { ...spec, at: T0 + MINUTE }));
    clock.advance(2 * MINUTE);
    projection.refresh();
    expect(projection.features()[0]).toMatchObject({ waiting: "spec" });
    expect(boards.length).toBeGreaterThanOrEqual(2);
  });

  it("does not repeat a board that did not change", () => {
    const { record, projection, bus } = setup();
    let count = 0;
    bus.subscribe((m) => {
      if (m.kind === "features_changed") count += 1;
    });
    projection.start();
    record(makeEvent("prompt_received", spec));
    const after = count;
    projection.refresh();
    projection.refresh();
    expect(count).toBe(after);
  });

  it("follows the owner's approvals and thread names", () => {
    const approvals: { project: string; feature: string; stage: "spec"; at: number }[] = [];
    const names = new Map<string, string>();
    const { log, bus, clock, record } = setup();
    const projection = new OfficeProjection({
      log,
      bus,
      clock,
      roster: testRoster,
      featureNotes: { approvals: () => approvals, names: () => names },
    });
    projection.start();
    record(makeEvent("session_finished", { ...spec, at: T0 }));
    clock.advance(MINUTE);
    projection.refresh();
    expect(projection.features()[0]?.waiting).toBe("spec");

    approvals.push({ project: "parks-and-recs", feature: "x", stage: "spec", at: T0 + MINUTE });
    projection.refresh();
    expect(projection.features()[0]).toMatchObject({ readyFor: "build" });

    record(makeEvent("prompt_received", { sessionId: "mail", agentId: "reviewer", project: "inbox" }));
    names.set("mail", "inbox-zero");
    projection.refresh();
    expect(stateOf(projection.snapshot(), "reviewer")?.feature).toBe("inbox-zero");
  });
});

describe("OfficeProjection.threadFacts (what the office heard from a thread, for release requests)", () => {
  it("tells the project, the role the thread named and when it was last heard, and never what it said", () => {
    const { record, projection } = setup();
    projection.start();
    record(
      makeEvent("prompt_received", { sessionId: "s-rel", project: "parks-and-recs", role: "release keeper" }),
    );

    expect(projection.threadFacts("s-rel")).toEqual({
      project: "parks-and-recs",
      role: "release-keeper",
      lastEventAt: T0,
    });
  });

  it("leaves the role out when the thread named none, and knows nothing of a thread never heard from", () => {
    const { record, projection } = setup();
    projection.start();
    record(makeEvent("prompt_received", { sessionId: "s-none" }));

    expect(projection.threadFacts("s-none")).toEqual({ project: "parks-and-recs", lastEventAt: T0 });
    expect(projection.threadFacts("s-unknown")).toBeUndefined();
  });

  it("names the repositories its threads' pull requests belong to, newest thread first, once each", () => {
    const { record, projection, clock } = setup();
    projection.start();
    record(makeEvent("prompt_received", { sessionId: "s1", pullRequest: "me/next-game#316" }));
    clock.advance(MINUTE);
    record(makeEvent("prompt_received", { sessionId: "s2", pullRequest: "me/office#7" }));
    clock.advance(MINUTE);
    record(makeEvent("prompt_received", { sessionId: "s3", pullRequest: "me/next-game#317" }));
    record(makeEvent("prompt_received", { sessionId: "s4" }));
    expect(projection.pullRequestRepos()).toEqual(["me/next-game", "me/office"]);
  });

  it("also names a repository only an earlier pull request of a thread belonged to", () => {
    const { record, projection, clock } = setup();
    projection.start();
    record(makeEvent("prompt_received", { sessionId: "s1", pullRequest: "me/relay#2" }));
    clock.advance(MINUTE);
    record(makeEvent("prompt_received", { sessionId: "s1", pullRequest: "me/office#7" }));
    expect([...projection.pullRequestRepos()].sort()).toEqual(["me/office", "me/relay"]);
  });
});

describe("a published release finishes the row (finish-release-row-when-published)", () => {
  const ship = {
    sessionId: "rosa",
    agentId: "release-keeper",
    project: "parks-and-recs",
    workKind: "release" as const,
    feature: "next-release",
  };

  it("the real case: Rosa's Next release row with v0.17.0 published once, kept across a restart", () => {
    const dir = mkdtempSync(join(tmpdir(), "release-row-"));
    try {
      const dbPath = join(dir, "office.db");
      const { log, bus, clock, record } = setup();
      record(makeEvent("session_started", { ...ship, at: T0 }));
      record(makeEvent("session_finished", { ...ship, at: T0 + 5 * MINUTE }));
      clock.advance(30 * MINUTE);

      // The door publishes, and writes its own record after GitHub says yes.
      const history = ReleaseHistory.open(new Database(dbPath), () => T0 + 10 * MINUTE);
      history.add({
        action: "publish",
        repo: "lcnunes09/parks-and-recs",
        version: "v0.17.0",
        result: "published",
        link: "https://github.com/lcnunes09/parks-and-recs/releases/tag/v0.17.0",
      });

      // A restart: a new projection and a reopened history (nothing is held in memory).
      const reopened = ReleaseHistory.open(new Database(dbPath), () => T0 + 99 * MINUTE);
      const restarted = new OfficeProjection({
        log,
        bus,
        clock,
        roster: testRoster,
        featureNotes: { approvals: () => [], names: () => new Map(), published: () => reopened.published() },
      });
      restarted.start();
      expect(restarted.features()[0]?.published).toMatchObject({ version: "v0.17.0", at: T0 + 10 * MINUTE });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("with no record of a publish the row is as it was", () => {
    const { record, projection } = setup();
    projection.start();
    record(makeEvent("session_started", { ...ship, at: T0 }));
    expect(projection.features()[0]?.published).toBeUndefined();
  });

  it("seats a sixth Builder thread with no line row once four of five finished threads let go (free-seat-when-turn-ends)", () => {
    const roster: Roster = {
      agents: () => [
        { id: "generalist", scheduled: false, kind: "main-session" },
        { id: "builder", scheduled: false, kind: "claude-code-subagent" },
      ],
      maxExtras: () => 4,
    };
    const { record, clock, projection } = setup(roster);
    projection.start();
    const thread = (n: number, type: Parameters<typeof makeEvent>[0], at: number) =>
      makeEvent(type, {
        agentId: "generalist",
        sessionId: `t${String(n)}`,
        runsIn: "cloud",
        sessionName: `Builder: thread ${String(n)}`,
        at,
      });
    for (let n = 1; n <= 5; n += 1) record(thread(n, "prompt_received", T0 + n * SECOND));
    for (let n = 1; n <= 4; n += 1) record(thread(n, "reply_ready", T0 + MINUTE + n * SECOND));
    record(thread(5, "tool_started", T0 + 3 * MINUTE));

    clock.advance(4 * MINUTE);
    record(thread(6, "prompt_received", T0 + 4 * MINUTE));
    projection.refresh();

    expect(projection.threads().waiting).toEqual([]);
  });

  it("names every pull request its threads reported, once each (clear-stale-rows)", () => {
    const { record, projection, clock } = setup();
    projection.start();
    record(makeEvent("prompt_received", { sessionId: "s1", pullRequest: "me/relay#2" }));
    clock.advance(MINUTE);
    record(makeEvent("prompt_received", { sessionId: "s1", pullRequest: "me/office#7" }));
    record(makeEvent("prompt_received", { sessionId: "s2", pullRequest: "me/office#7" }));
    record(makeEvent("prompt_received", { sessionId: "s3" }));
    expect([...projection.pullRequestRefs()].sort()).toEqual(["me/office#7", "me/relay#2"]);
  });
});

describe("OfficeProjection batch", () => {
  it("works out the picture once for a whole batch of notes, not once per note", () => {
    const { record, projection, bus } = setup();
    projection.start();
    let refreshes = 0;
    bus.subscribe((m) => {
      if (m.kind === "threads_changed") refreshes += 1;
    });
    projection.batch(() => {
      for (let i = 0; i < 20; i += 1) record(makeEvent("prompt_received", { sessionId: `s${String(i)}` }));
    });
    expect(refreshes).toBe(1);
    expect(projection.snapshot().length).toBeGreaterThan(0);
  });

  it("still shows the notes, and leaves batching cleanly when the work throws", () => {
    const { record, projection } = setup();
    projection.start();
    expect(() =>
      projection.batch(() => {
        record(makeEvent("approval_requested"));
        throw new Error("stop");
      }),
    ).toThrow("stop");
    expect(stateOf(projection.snapshot(), "builder")?.state).toBe("blocked");
    record(makeEvent("prompt_received"));
    expect(stateOf(projection.snapshot(), "builder")?.state).toBe("thinking");
  });
});

describe("OfficeProjection desks (bigger-office)", () => {
  it("hands its picture to the desk planner when it starts and after every change", () => {
    const seen: number[] = [];
    const log = SqliteEventLog.open(":memory:");
    const bus = new InProcessEventBus<OfficeMessage>();
    const clock = manualClock();
    const record = recordActivity({ log, bus, clock });
    const projection = new OfficeProjection({
      log,
      bus,
      clock,
      roster: testRoster,
      desks: { refresh: (agents) => seen.push(agents.length) },
    });
    projection.start();
    expect(seen).toHaveLength(1);

    record(makeEvent("prompt_received"));

    expect(seen.length).toBeGreaterThan(1);
    expect(seen.at(-1)).toBeGreaterThan(0);
  });
});
