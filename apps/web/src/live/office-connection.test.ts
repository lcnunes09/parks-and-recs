import { describe, expect, it } from "vitest";
import {
  BANTER_WAIT_MS,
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

    expect(h.connection.answer("q2", "allow", true)).toBe(true);
    expect(h.last().sent.at(-1)).toBe(
      JSON.stringify({ type: "answer", id: "q2", behavior: "allow", always: true }),
    );
    expect(h.connection.modelAction("approve", "builder", "claude-opus-5-5")).toBe(true);
    expect(h.last().sent.at(-1)).toBe(
      JSON.stringify({ type: "model_approve", agentId: "builder", model: "claude-opus-5-5" }),
    );
    expect(h.connection.modelAction("remove", "builder", "claude-opus-5-5")).toBe(true);
    expect(h.last().sent.at(-1)).toBe(
      JSON.stringify({ type: "model_remove", agentId: "builder", model: "claude-opus-5-5" }),
    );

    h.last().handlers.onClose(1006);
    expect(h.connection.answer("q1", "deny")).toBe(false);
    expect(h.connection.modelAction("approve", "builder", "claude-opus-5-5")).toBe(false);
  });

  it("ignores messages it does not understand", () => {
    const h = harness();
    h.connection.start();
    h.last().handlers.onMessage("not json");

    expect(h.events.filter((e) => e.type !== "status")).toEqual([]);
  });
});

describe("asking the office for café lines", () => {
  const ASK = {
    spot: "café",
    speakers: ["builder", "reviewer"],
    moods: ["happy", "tired"],
  } as const;
  function liveHarness() {
    const h = harness();
    h.connection.start();
    h.last().handlers.onOpen();
    h.last().handlers.onMessage(SNAPSHOT);
    return h;
  }
  const sentAsk = (h: ReturnType<typeof harness>) =>
    JSON.parse(h.last().sent.at(-1) ?? "{}") as { id: string };

  it("A good answer: sends the conversation's facts and resolves with the office's lines, not passing them to the store", async () => {
    const h = liveHarness();
    const answer = h.connection.banter(ASK);
    const { id } = sentAsk(h);
    const before = h.events.length;
    h.last().handlers.onMessage(
      JSON.stringify({
        type: "banter",
        id,
        lines: [{ speaker: "reviewer", text: "Best coffee in the park." }],
      }),
    );

    expect(sentAsk(h)).toEqual({ type: "banter", id, ...ASK });
    expect(await answer).toEqual([{ speaker: "reviewer", text: "Best coffee in the park." }]);
    expect(h.events.length).toBe(before);
    expect(h.timers.at(-1)?.cancelled).toBe(true);
  });

  it("The office says no: resolves with nothing, so the written lines carry on", async () => {
    const h = liveHarness();
    const answer = h.connection.banter(ASK);
    h.last().handlers.onMessage(JSON.stringify({ type: "banter", id: sentAsk(h).id, none: true }));
    expect(await answer).toBeUndefined();
  });

  it("No answer in time: gives up after twelve seconds", async () => {
    const h = liveHarness();
    const answer = h.connection.banter(ASK);
    const timer = h.timers.at(-1);
    expect(timer?.ms).toBe(BANTER_WAIT_MS);
    timer?.run();
    expect(await answer).toBeUndefined();
  });

  it("The office goes away: every waiting request gives up", async () => {
    const h = liveHarness();
    const answers = [h.connection.banter(ASK), h.connection.banter(ASK)];
    h.last().handlers.onClose(1006);
    expect(await Promise.all(answers)).toEqual([undefined, undefined]);
  });

  it("Not live: sends nothing and resolves with nothing at once", async () => {
    const h = harness();
    h.connection.start();
    h.last().handlers.onOpen();
    expect(await h.connection.banter(ASK)).toBeUndefined();
    expect(h.last().sent).toEqual([KEY]);
  });

  it("gives each request its own id and ignores an answer nobody is waiting for", async () => {
    const h = liveHarness();
    const first = h.connection.banter(ASK);
    const firstId = sentAsk(h).id;
    void h.connection.banter(ASK);
    expect(sentAsk(h).id).not.toBe(firstId);
    h.last().handlers.onMessage(JSON.stringify({ type: "banter", id: "nobody", lines: [] }));
    h.last().handlers.onMessage(JSON.stringify({ type: "banter", id: firstId }));
    expect(await first).toBeUndefined();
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
      approvals: [{ agentId: "builder", model: "claude-opus-5-5", approvedOn: "2026-12-08" }],
      alerts: [{ agentId: "generalist", model: "claude-fable-5-2", where: "session" }],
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
    const good = { id: "q1", agentId: "builder", tool: "Bash", preview: "npm test" };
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

  it("keeps the budget from the picture and each change, and the office's own lines", () => {
    const budget = { on: true, star: "builder" };
    expect(parseMessage(JSON.stringify({ ...JSON.parse(SNAPSHOT), budget }))).toMatchObject({ budget });
    expect(parseMessage(JSON.stringify({ ...JSON.parse(SNAPSHOT), budget: { on: "?" } }))).not.toHaveProperty(
      "budget",
    );
    expect(parseMessage(JSON.stringify({ type: "budget", budget }))).toEqual({ type: "budget", budget });
    expect(parseMessage(JSON.stringify({ type: "budget", budget: 3 }))).toBeUndefined();
    expect(
      parseMessage(JSON.stringify({ type: "say", from: "builder", text: "A good day.", kind: "growth" })),
    ).toEqual({
      type: "say",
      line: { from: "builder", text: "A good day.", kind: "growth" },
    });
    expect(
      parseMessage(JSON.stringify({ type: "say", from: "builder", text: "Hi", kind: "work" })),
    ).toBeUndefined();
  });

  it("keeps only lines with a speaker and text from a banter answer", () => {
    expect(
      parseMessage(
        JSON.stringify({
          type: "banter",
          id: "b1",
          lines: [{ speaker: "builder", text: "Hi", extra: 1 }, { speaker: 3 }, "nope"],
        }),
      ),
    ).toEqual({ type: "banter", id: "b1", lines: [{ speaker: "builder", text: "Hi" }] });
    expect(parseMessage(JSON.stringify({ type: "banter", id: "b1", lines: [{}] }))).toEqual({
      type: "banter",
      id: "b1",
    });
    expect(parseMessage(JSON.stringify({ type: "banter", id: 1 }))).toBeUndefined();
  });

  it("ignores unknown types, non-objects and broken changes", () => {
    expect(parseMessage(JSON.stringify({ type: "hello" }))).toBeUndefined();
    expect(parseMessage("42")).toBeUndefined();
    expect(parseMessage(JSON.stringify({ type: "agent", agent: { state: "idle" } }))).toBeUndefined();
    expect(parseMessage(JSON.stringify({ type: "snapshot", agents: [] }))).toBeUndefined();
  });
});
