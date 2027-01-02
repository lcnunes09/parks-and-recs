import { describe, expect, it } from "vitest";
import { ALERTS_ON } from "@parks-and-recs/core";
import {
  KEY_REFUSED,
  OfficeConnection,
  parseMessage,
  type ConnectionEvent,
  type SocketHandlers,
} from "./office-connection.ts";

const KEY = "k".repeat(40);
const SNAPSHOT = JSON.stringify({
  type: "snapshot",
  agents: [{ agentId: "builder", state: "idle" }],
  team: [{ agentId: "builder", title: "Builder", kind: "claude-code-subagent", desk: [], seat: 4 }],
});

function harness(options: { key?: string | undefined; random?: number } = {}) {
  const events: ConnectionEvent[] = [];
  const sockets: { url: string; handlers: SocketHandlers; sent: string[]; closed: boolean }[] = [];
  const timers: { run: () => void; ms: number; cancelled: boolean }[] = [];
  let key: string | undefined = "key" in options ? options.key : KEY;
  let forgotten = false;
  const connection = new OfficeConnection({
    url: "ws://localhost:4317/live",
    keys: {
      key: () => key,
      forget: () => {
        key = undefined;
        forgotten = true;
      },
    },
    open: (url, handlers) => {
      const socket = { url, handlers, sent: [] as string[], closed: false };
      sockets.push(socket);
      return { send: (text) => socket.sent.push(text), close: () => (socket.closed = true) };
    },
    schedule: (run, ms) => {
      const timer = { run, ms, cancelled: false };
      timers.push(timer);
      return () => (timer.cancelled = true);
    },
    random: () => options.random ?? 0,
    onEvent: (event) => events.push(event),
  });
  const statuses = () => events.flatMap((e) => (e.type === "status" ? [e.status] : []));
  const last = () => {
    const socket = sockets.at(-1);
    if (!socket) throw new Error("no socket opened");
    return socket;
  };
  return { connection, events, sockets, timers, statuses, last, forgotten: () => forgotten };
}

describe("OfficeConnection", () => {
  it("sends the key first, then passes on the whole picture and goes live", () => {
    const h = harness();
    h.connection.start();
    h.last().handlers.onOpen();
    h.last().handlers.onMessage(SNAPSHOT);

    expect(h.last().url).toBe("ws://localhost:4317/live");
    expect(h.last().sent).toEqual([KEY]);
    expect(h.statuses()).toEqual(["connecting", "live"]);
    expect(h.events.find((e) => e.type === "snapshot")).toMatchObject({
      agents: [{ agentId: "builder", state: "idle" }],
      team: [{ agentId: "builder", seat: 4 }],
    });
  });

  it("passes on each change", () => {
    const h = harness();
    h.connection.start();
    h.last().handlers.onMessage(
      JSON.stringify({ type: "agent", agent: { agentId: "builder", state: "thinking" } }),
    );

    expect(h.events.at(-1)).toEqual({ type: "agent", agent: { agentId: "builder", state: "thinking" } });
  });

  it("does not connect at all without a key, and says so", () => {
    const h = harness({ key: undefined });
    h.connection.start();

    expect(h.sockets).toHaveLength(0);
    expect(h.statuses()).toEqual(["no-key"]);
  });

  it("forgets a refused key and stops trying", () => {
    const h = harness();
    h.connection.start();
    h.last().handlers.onClose(KEY_REFUSED);

    expect(h.forgotten()).toBe(true);
    expect(h.statuses()).toEqual(["connecting", "no-key"]);
    expect(h.timers).toHaveLength(0);
  });

  it("keeps the key and tries again when the office closed a window that was too slow to send it", () => {
    // 4008: the office's own code for "no key arrived in time" (a slow page), not a wrong key.
    const h = harness();
    h.connection.start();
    h.last().handlers.onClose(4008);

    expect(h.forgotten()).toBe(false);
    expect(h.statuses()).toEqual(["connecting", "offline"]);
    expect(h.timers).toHaveLength(1);
  });

  it("says it is offline and retries with growing pauses, up to ten seconds", () => {
    const h = harness();
    h.connection.start();
    for (let i = 0; i < 7; i += 1) {
      h.last().handlers.onClose(1006);
      h.timers.at(-1)?.run();
    }

    expect(h.timers.map((t) => t.ms)).toEqual([500, 1000, 2000, 4000, 8000, 10000, 10000]);
    expect(h.statuses().slice(0, 3)).toEqual(["connecting", "offline", "offline"]);
  });

  it("shortens each pause by up to half at random, so many windows do not retry together", () => {
    const h = harness({ random: 0.5 });
    h.connection.start();
    h.last().handlers.onClose(1006);

    expect(h.timers[0]?.ms).toBe(375);
  });

  it("starts the pauses again from the shortest once the office is back", () => {
    const h = harness();
    h.connection.start();
    h.last().handlers.onClose(1006);
    h.timers.at(-1)?.run();
    h.last().handlers.onClose(1006);
    h.timers.at(-1)?.run();
    h.last().handlers.onMessage(SNAPSHOT);
    h.last().handlers.onClose(1006);

    expect(h.timers.map((t) => t.ms)).toEqual([500, 1000, 500]);
  });

  it("stops cleanly: closes the socket, cancels a pending retry, and ignores the close that follows", () => {
    const h = harness();
    h.connection.start();
    h.last().handlers.onClose(1006);
    h.timers.at(-1)?.run();
    const socket = h.last();

    h.connection.stop();
    socket.handlers.onClose(1000);

    expect(socket.closed).toBe(true);
    expect(h.timers).toHaveLength(1);
  });

  it("cancels a retry that is still waiting when stopped", () => {
    const h = harness();
    h.connection.start();
    h.last().handlers.onClose(1006);

    h.connection.stop();

    expect(h.timers[0]?.cancelled).toBe(true);
  });

  it("sends your answer only once the office has taken the key and is live", () => {
    const h = harness();
    h.connection.start();
    h.last().handlers.onOpen();
    expect(h.connection.answer("q1", "allow")).toBe(false);

    h.last().handlers.onMessage(SNAPSHOT);
    expect(h.connection.answer("q1", "allow")).toBe(true);
    expect(h.last().sent.at(-1)).toBe(JSON.stringify({ type: "answer", id: "q1", behavior: "allow" }));

    expect(h.connection.answer("q2", "allow", "thread")).toBe(true);
    expect(h.last().sent.at(-1)).toBe(
      JSON.stringify({ type: "answer", id: "q2", behavior: "allow", allowFor: "thread" }),
    );
    const approve = {
      action: "approve",
      agentId: "builder",
      model: "claude-opus-5-5",
      scope: "project",
    } as const;
    expect(h.connection.modelAction(approve)).toBe(true);
    expect(h.last().sent.at(-1)).toBe(
      JSON.stringify({
        type: "model_approve",
        agentId: "builder",
        model: "claude-opus-5-5",
        scope: "project",
      }),
    );
    const remove = { action: "remove", scope: "thread", key: "s1", model: "claude-opus-5-5" } as const;
    expect(h.connection.modelAction(remove)).toBe(true);
    expect(h.last().sent.at(-1)).toBe(
      JSON.stringify({ type: "model_remove", scope: "thread", key: "s1", model: "claude-opus-5-5" }),
    );

    h.last().handlers.onClose(1006);
    expect(h.connection.answer("q1", "deny")).toBe(false);
    expect(h.connection.modelAction(approve)).toBe(false);
  });

  it("ignores messages it does not understand", () => {
    const h = harness();
    h.connection.start();
    h.last().handlers.onMessage("not json");

    expect(h.events.filter((e) => e.type !== "status")).toEqual([]);
  });
});

describe("your walks", () => {
  function liveHarness() {
    const h = harness();
    h.connection.start();
    h.last().handlers.onOpen();
    h.last().handlers.onMessage(SNAPSHOT);
    return h;
  }

  it("You walk: sends where you clicked, or the place you picked, to the office", () => {
    const h = liveHarness();

    expect(h.connection.walk({ to: { x: 3.5, z: -2 } })).toBe(true);
    expect(h.connection.walk({ place: "cafe" })).toBe(true);
    expect(h.last().sent.slice(-2)).toEqual([
      JSON.stringify({ type: "walk", to: { x: 3.5, z: -2 } }),
      JSON.stringify({ type: "walk", place: "cafe" }),
    ]);
  });

  it("Turn each part off: sends your four alert switches to the office, only while live", () => {
    const h = liveHarness();
    const switches = { ...ALERTS_ON, lantern: false };

    expect(h.connection.setAlerts(switches)).toBe(true);
    expect(h.last().sent.at(-1)).toBe(JSON.stringify({ type: "alerts", alerts: switches }));
  });

  it("Approving and naming (work-pipeline): sends your tap and your name, only while live", () => {
    const h = liveHarness();

    expect(h.connection.approveFeature("parks-and-recs", "show-questions", "spec")).toBe(true);
    expect(h.connection.nameFeature("builder", "inbox-zero")).toBe(true);
    expect(h.last().sent.slice(-2)).toEqual([
      JSON.stringify({
        type: "feature_approve",
        project: "parks-and-recs",
        feature: "show-questions",
        stage: "spec",
      }),
      JSON.stringify({ type: "feature_name", agentId: "builder", feature: "inbox-zero" }),
    ]);

    expect(h.connection.chooseRole("thread-1", "reviewer")).toBe(true);
    expect(h.last().sent.at(-1)).toBe(
      JSON.stringify({ type: "role_choose", sessionId: "thread-1", role: "reviewer" }),
    );

    const idle = harness();
    idle.connection.start();
    idle.last().handlers.onOpen();
    expect(idle.connection.chooseRole("thread-1", "reviewer")).toBe(false);
    expect(idle.connection.approveFeature("p", "f", "spec")).toBe(false);
    expect(idle.connection.nameFeature("builder", "f")).toBe(false);
  });

  it("Not live: sends nothing, so you stay where the office last showed you", () => {
    const h = harness();
    h.connection.start();
    h.last().handlers.onOpen();

    expect(h.connection.walk({ place: "cafe" })).toBe(false);
    expect(h.last().sent).toEqual([KEY]);
  });
});

describe("parseMessage: pull requests (read-pr-state-for-phases)", () => {
  const pr = { repo: "o/r", number: 3, branch: "b", state: "merged", at: 5 };

  it("reads what the office can read of pull requests, from the snapshot and from news", () => {
    const reading = { status: "connected", records: [pr] };
    const snapshot = JSON.stringify({ type: "snapshot", agents: [], team: [], pullRequests: reading });
    expect(parseMessage(snapshot)).toMatchObject({ pullRequests: reading });
    expect(parseMessage(JSON.stringify({ type: "pull_requests", pullRequests: reading }))).toEqual({
      type: "pull_requests",
      pullRequests: reading,
    });
  });

  it("keeps the health of an open pull request, and only its two known words each", () => {
    const open = { repo: "o/r", number: 4, branch: "b", state: "open" };
    const reading = {
      status: "connected",
      checksUnreadable: ["o/r", 7],
      records: [
        { ...open, health: { merge: "conflicts", checks: "failing", names: ["SECRET"] } },
        { ...open, number: 5, health: { merge: "weird", checks: "passing" } },
        { ...open, number: 6, health: "SECRET" },
      ],
    };
    const message = parseMessage(JSON.stringify({ type: "pull_requests", pullRequests: reading }));
    expect(message).toEqual({
      type: "pull_requests",
      pullRequests: {
        status: "connected",
        checksUnreadable: ["o/r"],
        records: [
          { ...open, health: { merge: "conflicts", checks: "failing" } },
          { ...open, number: 5 },
          { ...open, number: 6 },
        ],
      },
    });
  });

  it("keeps a not-read reason only when it is one of the four fixed words", () => {
    const open = { repo: "o/r", number: 4, branch: "b", state: "open" };
    const reading = {
      status: "connected",
      records: [
        { ...open, unread: "read-failed" },
        { ...open, number: 5, unread: "SECRET TEXT FROM GITHUB" },
      ],
    };
    const message = parseMessage(JSON.stringify({ type: "pull_requests", pullRequests: reading }));
    expect(message).toEqual({
      type: "pull_requests",
      pullRequests: {
        status: "connected",
        records: [
          { ...open, unread: "read-failed" },
          { ...open, number: 5 },
        ],
      },
    });
  });

  it("keeps the time of a health reading only when it is a number", () => {
    const open = { repo: "o/r", number: 4, branch: "b", state: "open" };
    const reading = {
      status: "connected",
      records: [
        { ...open, health: { merge: "clean", checks: "running", readAt: 5_000 } },
        { ...open, number: 5, health: { merge: "clean", checks: "running", readAt: "SECRET" } },
      ],
    };
    const message = parseMessage(JSON.stringify({ type: "pull_requests", pullRequests: reading }));
    expect(message).toEqual({
      type: "pull_requests",
      pullRequests: {
        status: "connected",
        records: [
          { ...open, health: { merge: "clean", checks: "running", readAt: 5_000 } },
          { ...open, number: 5, health: { merge: "clean", checks: "running" } },
        ],
      },
    });
  });

  it("keeps only the five facts and drops anything else a message carries", () => {
    const reading = { status: "old", records: [{ ...pr, title: "SECRET" }, { number: "x" }, 4] };
    const message = parseMessage(JSON.stringify({ type: "pull_requests", pullRequests: reading }));
    expect(message).toEqual({ type: "pull_requests", pullRequests: { status: "old", records: [pr] } });
  });

  it("keeps which repositories are read, whether a token is set, what was found, when it was last checked and why not", () => {
    const reading = {
      status: "connected",
      records: [pr],
      hasToken: true,
      repos: [
        { repo: "me/office", source: "clone", state: "read" },
        { repo: "me/library", source: "added", state: "refused", junk: "x" },
        { repo: "bad", source: "elsewhere", state: "read" },
      ],
      found: ["me/other", 7],
      checkedAt: 99,
      problem: "unreachable",
    };
    const message = parseMessage(JSON.stringify({ type: "pull_requests", pullRequests: reading }));
    expect(message).toEqual({
      type: "pull_requests",
      pullRequests: {
        status: "connected",
        records: [pr],
        hasToken: true,
        repos: [
          { repo: "me/office", source: "clone", state: "read" },
          { repo: "me/library", source: "added", state: "refused" },
        ],
        found: ["me/other"],
        checkedAt: 99,
        problem: "unreachable",
      },
    });
  });

  it("keeps a repository heard from notes, with its own unreachable state", () => {
    const message = parseMessage(
      JSON.stringify({
        type: "pull_requests",
        pullRequests: {
          status: "connected",
          records: [],
          repos: [{ repo: "me/game", source: "notes", state: "unreachable" }],
        },
      }),
    );
    expect(message).toMatchObject({
      pullRequests: { repos: [{ repo: "me/game", source: "notes", state: "unreachable" }] },
    });
  });

  it("ignores a reading with an unknown status", () => {
    expect(
      parseMessage(JSON.stringify({ type: "pull_requests", pullRequests: { status: "wat", records: [] } })),
    ).toBeUndefined();
  });
});

describe("parseMessage: features (work-pipeline)", () => {
  const feature = { project: "p", name: "x", steps: [], working: [] };

  it("reads the board from the snapshot and from news, and drops what is not a feature", () => {
    const snapshot = JSON.stringify({ type: "snapshot", agents: [], team: [], features: [feature, 7] });
    expect(parseMessage(snapshot)).toMatchObject({ features: [feature] });
    expect(parseMessage(JSON.stringify({ type: "features", features: [feature, { name: 1 }] }))).toEqual({
      type: "features",
      features: [feature],
    });
    expect(parseMessage(JSON.stringify({ type: "features", features: "x" }))).toBeUndefined();
  });

  it("reads a changed team list and keeps only members with an id and a desk (new-agents-join-office)", () => {
    const member = { agentId: "wren", seat: 9, title: "Watcher", kind: "hired-agent", desk: [] };

    expect(parseMessage(JSON.stringify({ type: "team", team: [member, { agentId: "x" }, 4] }))).toEqual({
      type: "team",
      team: [member],
    });
    expect(parseMessage(JSON.stringify({ type: "team", team: "x" }))).toBeUndefined();
  });
});

describe("parseMessage: threads (seat-threads-by-role)", () => {
  const waiting = { sessionId: "b", project: "p", skill: "builder", since: 5 };
  const lone = { project: "p", sessionId: "a", teammate: "generalist", working: true, since: 1 };
  const board = { lone: [lone, 7], waiting: [waiting, { skill: 1 }] };

  it("reads the board from the snapshot and from news, and drops what is not a thread", () => {
    const clean = { lone: [lone], waiting: [waiting] };
    const snapshot = JSON.stringify({ type: "snapshot", agents: [], team: [], threads: board });
    expect(parseMessage(snapshot)).toMatchObject({ threads: clean });
    expect(parseMessage(JSON.stringify({ type: "threads", threads: board }))).toEqual({
      type: "threads",
      threads: clean,
    });
    expect(parseMessage(JSON.stringify({ type: "threads", threads: "x" }))).toBeUndefined();
  });

  it("keeps the project chat rows and drops what is not one", () => {
    const chat = { project: "p", sessionId: "c", since: 3 };
    const withChats = { ...board, chats: [chat, { project: 1 }] };
    expect(parseMessage(JSON.stringify({ type: "threads", threads: withChats }))).toEqual({
      type: "threads",
      threads: { lone: [lone], waiting: [waiting], chats: [chat] },
    });
  });
});

describe("parseMessage", () => {
  it("Wrong read key: keeps refused from the snapshot, as yes or no only", () => {
    const snapshot = (cloudCrew: unknown) =>
      JSON.stringify({ type: "snapshot", cloudCrew, agents: [], team: [] });

    expect(parseMessage(snapshot({ on: true, refused: true }))).toMatchObject({
      cloudCrew: { on: true, refused: true },
    });
    expect(parseMessage(snapshot({ on: true, refused: "yes" }))).toMatchObject({ cloudCrew: { on: true } });
    expect(parseMessage(snapshot({ on: true, refused: "yes" }))).not.toHaveProperty("cloudCrew.refused");
  });

  it("reads the projects heard of, from the snapshot and from news, and drops a shape it does not know (tidy-office-panels)", () => {
    const heard = [{ name: "parks-and-recs", lastNoteAt: 1_700_000_000_000 }];
    const snapshot = JSON.stringify({
      type: "snapshot",
      agents: [],
      team: [],
      projects: [...heard, { name: 3 }, "x"],
    });

    expect(parseMessage(snapshot)).toMatchObject({ type: "snapshot", projects: heard });
    expect(parseMessage(JSON.stringify({ type: "projects", projects: heard }))).toEqual({
      type: "projects",
      projects: heard,
    });
    expect(parseMessage(JSON.stringify({ type: "projects", projects: "all" }))).toBeUndefined();
    expect(parseMessage(JSON.stringify({ type: "snapshot", agents: [], team: [] }))).not.toHaveProperty(
      "projects",
    );
  });

  it("reads the office's news that the relay started or stopped refusing", () => {
    expect(
      parseMessage(JSON.stringify({ type: "cloud_crew", cloudCrew: { on: true, refused: true } })),
    ).toEqual({
      type: "cloud_crew",
      cloudCrew: { on: true, refused: true },
    });
    expect(parseMessage(JSON.stringify({ type: "cloud_crew", cloudCrew: { on: true } }))).toEqual({
      type: "cloud_crew",
      cloudCrew: { on: true },
    });
    expect(parseMessage(JSON.stringify({ type: "cloud_crew", cloudCrew: "on" }))).toBeUndefined();
  });

  it("reads the model rules from the snapshot and from news, and drops a shape it does not know", () => {
    const rules = {
      approvals: [{ scope: "thread", key: "s1", model: "claude-opus-5-5", approvedOn: "2026-12-08" }],
      alerts: [
        {
          agentId: "generalist",
          model: "claude-fable-5-2",
          where: "session",
          runs: "local",
          sessionId: "s1",
        },
      ],
      sessions: { generalist: "s1" },
    };
    expect(
      parseMessage(JSON.stringify({ type: "snapshot", agents: [], team: [], modelRules: rules })),
    ).toMatchObject({ modelRules: rules });
    expect(
      parseMessage(JSON.stringify({ type: "snapshot", agents: [], team: [], modelRules: { approvals: 1 } })),
    ).not.toHaveProperty("modelRules");
    expect(parseMessage(JSON.stringify({ type: "model_rules", ...rules }))).toEqual({
      type: "model_rules",
      modelRules: rules,
    });
    expect(
      parseMessage(
        JSON.stringify({
          type: "model_rules",
          approvals: [],
          alerts: [{ agentId: "x", model: "m", where: "moon" }],
          sessions: {},
        }),
      ),
    ).toBeUndefined();
  });

  it("keeps this computer's name when the office shares, and drops a name that is not one", () => {
    const snapshot = (device: unknown) => JSON.stringify({ type: "snapshot", device, agents: [], team: [] });

    expect(parseMessage(snapshot("Home-PC"))).toMatchObject({ device: "Home-PC" });
    expect(parseMessage(snapshot("<b>Home-PC</b>"))).not.toHaveProperty("device");
    expect(parseMessage(snapshot(7))).not.toHaveProperty("device");
  });

  it("keeps the release the office says it is, and drops anything that is not a release", () => {
    const snapshot = (version: unknown) =>
      JSON.stringify({ type: "snapshot", version, agents: [], team: [] });

    expect(parseMessage(snapshot("v0.7.0"))).toMatchObject({ version: "v0.7.0" });
    expect(parseMessage(snapshot("dev"))).toMatchObject({ version: "dev" });
    expect(parseMessage(snapshot("<b>v1</b>"))).not.toHaveProperty("version");
    expect(parseMessage(snapshot(7))).not.toHaveProperty("version");
  });

  it("drops agents and team members that are missing what the window needs", () => {
    const event = parseMessage(
      JSON.stringify({
        type: "snapshot",
        agents: [{ agentId: "ok", state: "idle" }, { state: "idle" }, 7],
        team: [{ agentId: "ok", seat: 1 }, { agentId: "no-seat" }, null],
      }),
    );

    expect(event).toEqual({
      type: "snapshot",
      agents: [{ agentId: "ok", state: "idle" }],
      team: [{ agentId: "ok", seat: 1 }],
    });
  });

  it("keeps open questions from the picture and from each change, dropping broken ones", () => {
    const good = { id: "q1", agentId: "builder", sessionId: "s1", tool: "Bash", preview: "npm test" };
    const snapshot = parseMessage(JSON.stringify({ ...JSON.parse(SNAPSHOT), questions: [good, { id: 3 }] }));
    expect(snapshot).toMatchObject({ type: "snapshot", questions: [good] });
    expect(parseMessage(JSON.stringify({ type: "questions", questions: [good, "x"] }))).toEqual({
      type: "questions",
      questions: [good],
    });
    expect(parseMessage(SNAPSHOT)).not.toHaveProperty("questions");
  });

  it("keeps whether the Cloud crew is set up, and nothing else about it", () => {
    expect(parseMessage(JSON.stringify({ ...JSON.parse(SNAPSHOT), cloudCrew: { on: true } }))).toMatchObject({
      cloudCrew: { on: true },
    });
    const odd = parseMessage(JSON.stringify({ ...JSON.parse(SNAPSHOT), cloudCrew: { on: "yes", url: "x" } }));
    expect(odd).not.toHaveProperty("cloudCrew");
    const extra = parseMessage(
      JSON.stringify({ ...JSON.parse(SNAPSHOT), cloudCrew: { on: false, url: "x" } }),
    );
    expect(extra).toMatchObject({ cloudCrew: { on: false } });
    expect(extra && "cloudCrew" in extra ? extra.cloudCrew : undefined).toEqual({ on: false });
  });

  it("keeps the plan meter from the picture and each reading, and drops anything else (show-work-tokens)", () => {
    const plan = {
      line: true,
      reading: { fiveHour: { usedPercent: 42, resetsAt: 1_800_000_000 }, at: "2026-12-07T15:10:00.000Z" },
    };
    expect(parseMessage(JSON.stringify({ ...JSON.parse(SNAPSHOT), plan }))).toMatchObject({ plan });
    expect(
      parseMessage(JSON.stringify({ ...JSON.parse(SNAPSHOT), plan: { line: "yes" } })),
    ).not.toHaveProperty("plan");
    expect(parseMessage(JSON.stringify({ type: "plan", plan }))).toEqual({ type: "plan", plan });
    expect(parseMessage(JSON.stringify({ type: "plan", plan: 42 }))).toBeUndefined();
  });

  it("keeps work tokens from the picture and each change, and drops anything else (show-work-tokens)", () => {
    const work = { agents: {}, threads: [], days: [{ day: "2026-12-07", work: 5 }] };
    expect(parseMessage(JSON.stringify({ ...JSON.parse(SNAPSHOT), work }))).toMatchObject({ work });
    expect(parseMessage(JSON.stringify({ ...JSON.parse(SNAPSHOT), work: { agents: 1 } }))).not.toHaveProperty(
      "work",
    );
    expect(parseMessage(JSON.stringify({ type: "work", work }))).toEqual({ type: "work", work });
    expect(parseMessage(JSON.stringify({ type: "work", work: "lots" }))).toBeUndefined();
  });

  it("keeps the budget from the picture and each change", () => {
    const budget = { on: true, star: "builder" };
    expect(parseMessage(JSON.stringify({ ...JSON.parse(SNAPSHOT), budget }))).toMatchObject({ budget });
    expect(parseMessage(JSON.stringify({ ...JSON.parse(SNAPSHOT), budget: { on: "?" } }))).not.toHaveProperty(
      "budget",
    );
    expect(parseMessage(JSON.stringify({ type: "budget", budget }))).toEqual({ type: "budget", budget });
    expect(parseMessage(JSON.stringify({ type: "budget", budget: 3 }))).toBeUndefined();
  });

  it("keeps the office's life from the picture and from each second, and drops a broken frame", () => {
    const life = {
      tick: 5,
      wings: 0,
      agents: [{ id: "builder", at: { x: 1, z: 2 }, plan: { kind: "desk" }, needs: {} }],
      pets: [],
      ceo: { at: { x: 9, z: 7 }, plan: { kind: "desk" } },
      speaking: [],
    };
    expect(parseMessage(JSON.stringify({ ...JSON.parse(SNAPSHOT), life }))).toMatchObject({ life });
    expect(parseMessage(JSON.stringify({ ...JSON.parse(SNAPSHOT), life: { tick: 5 } }))).not.toHaveProperty(
      "life",
    );
    expect(parseMessage(JSON.stringify({ type: "life", life }))).toEqual({ type: "life", life });
    expect(parseMessage(JSON.stringify({ type: "life", life: { ...life, ceo: {} } }))).toBeUndefined();
  });

  it("A reload keeps the chat: keeps the office's lines from the picture and each new one, dropping broken ones", () => {
    const line = { at: 1_000, from: "builder", text: "Thinking", kind: "work" };
    expect(
      parseMessage(JSON.stringify({ ...JSON.parse(SNAPSHOT), chat: [line, { text: 3 }] })),
    ).toMatchObject({
      chat: [line],
    });
    expect(parseMessage(JSON.stringify({ type: "chat", line }))).toEqual({ type: "chat", line });
    expect(parseMessage(JSON.stringify({ type: "chat", line: { ...line, kind: "growth" } }))).toBeUndefined();
  });

  it("no longer takes model-written lines or office lines meant for the page to show itself", () => {
    expect(parseMessage(JSON.stringify({ type: "banter", id: "b1", lines: [] }))).toBeUndefined();
    expect(
      parseMessage(JSON.stringify({ type: "say", from: "builder", text: "A good day.", kind: "growth" })),
    ).toBeUndefined();
  });

  it("keeps the alert switches from the picture and each change, and drops a broken set", () => {
    const on = ALERTS_ON;
    const snapshot = parseMessage(JSON.stringify({ type: "snapshot", agents: [], team: [], alerts: on }));
    expect(snapshot).toMatchObject({ type: "snapshot", alerts: on });
    expect(parseMessage(JSON.stringify({ type: "alerts", alerts: { ...on, pixel: false } }))).toEqual({
      type: "alerts",
      alerts: { ...on, pixel: false },
    });
    expect(parseMessage(JSON.stringify({ type: "alerts", alerts: { pixel: false } }))).toBeUndefined();
    // An older office sends the first four switches only: the chime stays off and the green lamp on.
    const old = { lantern: false, pixel: true, jumpKey: true, tabCount: true };
    expect(parseMessage(JSON.stringify({ type: "alerts", alerts: old }))).toEqual({
      type: "alerts",
      alerts: { ...ALERTS_ON, lantern: false },
    });
    const broken = parseMessage(JSON.stringify({ type: "snapshot", agents: [], team: [], alerts: "off" }));
    expect(broken).not.toHaveProperty("alerts");
  });

  it("ignores unknown types, non-objects and broken changes", () => {
    expect(parseMessage(JSON.stringify({ type: "hello" }))).toBeUndefined();
    expect(parseMessage("42")).toBeUndefined();
    expect(parseMessage(JSON.stringify({ type: "agent", agent: { state: "idle" } }))).toBeUndefined();
    expect(parseMessage(JSON.stringify({ type: "snapshot", agents: [] }))).toBeUndefined();
  });
});

describe("project names (tidy-office-panels)", () => {
  it("reads the names you gave from the snapshot and from news, keeping only plain short text", () => {
    const names = { unknown: "Taxes", Email: 3, long: "x".repeat(41) };
    const snapshot = JSON.stringify({ type: "snapshot", agents: [], team: [], projectNames: names });

    expect(parseMessage(snapshot)).toMatchObject({ projectNames: { unknown: "Taxes" } });
    expect(parseMessage(JSON.stringify({ type: "project_names", names }))).toEqual({
      type: "project_names",
      names: { unknown: "Taxes" },
    });
    expect(parseMessage(JSON.stringify({ type: "project_names", names: "no" }))).toBeUndefined();
  });

  it("reads the office's refusal, only for reasons it knows", () => {
    const refused = { type: "rename_refused", project: "unknown", reason: "taken" };

    expect(parseMessage(JSON.stringify(refused))).toEqual(refused);
    expect(parseMessage(JSON.stringify({ ...refused, reason: "because" }))).toBeUndefined();
  });
});

describe("parseMessage: projects shown under another (match-project-name-and-titles)", () => {
  it("reads the choices from the picture and from each change, keeping only plain text", () => {
    const snapshot = JSON.stringify({
      type: "snapshot",
      agents: [],
      team: [],
      projectAliases: { "ng-cli": "next-game", odd: 5 },
    });

    expect(parseMessage(snapshot)).toMatchObject({ projectAliases: { "ng-cli": "next-game" } });
    expect(
      parseMessage(JSON.stringify({ type: "project_aliases", aliases: { "ng-cli": "next-game" } })),
    ).toEqual({ type: "project_aliases", aliases: { "ng-cli": "next-game" } });
    expect(parseMessage(JSON.stringify({ type: "project_aliases", aliases: "no" }))).toBeUndefined();
  });

  it("reads the office's refusal, only for reasons it knows", () => {
    const refused = { type: "show_under_refused", project: "ng-cli", reason: "unknown-project" };

    expect(parseMessage(JSON.stringify(refused))).toEqual(refused);
    expect(parseMessage(JSON.stringify({ ...refused, reason: "because" }))).toBeUndefined();
  });
});

describe("parseMessage: hidden projects (projects-page-redesign-and-hide)", () => {
  it("reads hidden projects from snapshot and updates, keeping only strings", () => {
    const snapshot = JSON.stringify({
      type: "snapshot",
      agents: [],
      team: [],
      projectHidden: ["ng-cli", 42],
    });

    expect(parseMessage(snapshot)).toMatchObject({ projectHidden: ["ng-cli"] });
    expect(parseMessage(JSON.stringify({ type: "project_hidden", hidden: ["ng-cli"] }))).toEqual({
      type: "project_hidden",
      hidden: ["ng-cli"],
    });
    expect(parseMessage(JSON.stringify({ type: "project_hidden", hidden: [123] }))).toBeUndefined();
    expect(parseMessage(JSON.stringify({ type: "project_hidden", hidden: "no" }))).toBeUndefined();
  });

  it("sends project_hide only when live", () => {
    const h = harness();
    h.connection.start();
    expect(h.connection.setProjectHidden("ng-cli", true)).toBe(false);
    h.last().handlers.onOpen();
    expect(h.connection.setProjectHidden("ng-cli", true)).toBe(false);
  });
});

describe("parseMessage: connections (connect-every-project)", () => {
  const connections = {
    rows: [{ kind: "computer-app", label: "Claude Code in Ubuntu", state: "connected" }],
    rulesBehind: [],
    notConnectedCount: 0,
    everythingConnected: true,
    footnote: "Environments that were never named or heard from cannot be listed.",
  };

  it("reads the rows from the picture and from each change", () => {
    const snapshot = JSON.stringify({ type: "snapshot", agents: [], team: [], connections });
    expect(parseMessage(snapshot)).toMatchObject({ type: "snapshot", connections });
    expect(parseMessage(JSON.stringify({ type: "connections", connections }))).toEqual({
      type: "connections",
      connections,
    });
  });

  it("drops rows that are not in the closed shape", () => {
    const bad = { ...connections, rows: [{ kind: "computer-app", label: "x", state: "fine" }] };
    expect(parseMessage(JSON.stringify({ type: "connections", connections: bad }))).toBeUndefined();
    expect(
      parseMessage(JSON.stringify({ type: "snapshot", agents: [], team: [], connections: bad })),
    ).not.toHaveProperty("connections");
  });
});

describe("naming a cloud environment", () => {
  it("sends the name only on a live connection", () => {
    const h = harness();
    h.connection.start();
    h.last().handlers.onOpen();
    expect(h.connection.addEnvironment("Hub cloud")).toBe(false);
  });
});

describe("the agent library (shared-agent-library)", () => {
  const card = {
    slug: "builder",
    name: "Builder",
    short: "Builds.",
    version: 2,
    mark: "Edited by you",
    shared: true,
    recommended: 0,
    hasDefault: true,
    newerDefault: false,
    suggestions: 0,
  };

  it("reads the cards from the snapshot and from news, whole cards only", () => {
    const bad = { ...card, slug: "../x" };
    expect(
      parseMessage(JSON.stringify({ type: "snapshot", agents: [], team: [], library: [card, bad] })),
    ).toMatchObject({ library: [card] });
    expect(parseMessage(JSON.stringify({ type: "library", library: [card, bad] }))).toEqual({
      type: "library",
      library: [card],
    });
    expect(parseMessage(JSON.stringify({ type: "library", library: "no" }))).toBeUndefined();
  });

  it("reads an opened agent, or the word that there is none", () => {
    const agent = { ...card, description: "d", rules: "## Role\nx", tools: [], projects: [] };
    expect(parseMessage(JSON.stringify({ type: "library_agent", slug: "builder", agent }))).toEqual({
      type: "library_agent",
      slug: "builder",
      agent,
    });
    expect(parseMessage(JSON.stringify({ type: "library_agent", slug: "builder", agent: null }))).toEqual({
      type: "library_agent",
      slug: "builder",
      agent: null,
    });
    expect(
      parseMessage(JSON.stringify({ type: "library_agent", slug: "builder", agent: { ...agent, rules: 5 } })),
    ).toBeUndefined();
  });
});

describe("the answer to a library save (shared-agent-library)", () => {
  it("reads a saved answer and a refusal, and drops anything else", () => {
    const saved = {
      type: "library_result",
      action: "save",
      slug: "builder",
      ok: true,
      version: 2,
      changed: true,
    };
    expect(parseMessage(JSON.stringify(saved))).toEqual({
      type: "library_result",
      result: { action: "save", slug: "builder", ok: true, version: 2, changed: true },
    });
    expect(parseMessage(JSON.stringify({ ...saved, ok: "yes" }))).toBeUndefined();
    expect(parseMessage(JSON.stringify({ ...saved, action: "wipe" }))).toBeUndefined();
  });
});

describe("the kept versions of an agent (shared-agent-library)", () => {
  it("reads the versions of the asked agent, whole entries only", () => {
    const entry = { version: 2, label: "Edited by you", short: "s", rules: "r" };
    expect(
      parseMessage(
        JSON.stringify({ type: "library_history", slug: "builder", versions: [entry, { version: 0 }] }),
      ),
    ).toEqual({ type: "library_history", slug: "builder", versions: [entry] });
    expect(
      parseMessage(JSON.stringify({ type: "library_history", slug: "../x", versions: [] })),
    ).toBeUndefined();
    expect(
      parseMessage(JSON.stringify({ type: "library_history", slug: "builder", versions: "no" })),
    ).toBeUndefined();
  });
});

describe("library versions (shared-agent-library)", () => {
  const versions = { "ios builder": 5, Bad: 3, zero: 0, fraction: 1.5, text: "9" };

  it("reads current versions from the snapshot and from news, keeping only a lower-case name with a whole version", () => {
    const snapshot = JSON.stringify({ type: "snapshot", agents: [], team: [], agentVersions: versions });
    expect(parseMessage(snapshot)).toMatchObject({ agentVersions: { "ios builder": 5 } });
    expect(parseMessage(JSON.stringify({ type: "agent_versions", agentVersions: versions }))).toEqual({
      type: "agent_versions",
      agentVersions: { "ios builder": 5 },
    });
    expect(parseMessage(JSON.stringify({ type: "agent_versions", agentVersions: "no" }))).toBeUndefined();
  });
});
