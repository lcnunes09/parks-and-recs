import { seatTeam, teamFrom } from "@parks-and-recs/core";
import { afterEach, describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { SqliteEventLog } from "../event-log/sqlite-event-log.ts";
import { ModelRules } from "../models/model-rules.ts";
import { SqliteModelApprovals } from "../models/sqlite-model-approvals.ts";
import { OfficeProjection } from "../projection/office-projection.ts";
import { recordActivity } from "../record-activity.ts";
import { freePort } from "../test-support/net.ts";
import { makeEvent, manualClock, testRoster } from "../test-support/events.ts";
import { parseModelAction } from "./live-window.ts";
import { buildOfficeApp, type OfficeApp } from "./office-app.ts";

const TOKEN = "test-token-that-is-long-enough-0123456789";
const apps: OfficeApp[] = [];

async function setup() {
  const port = await freePort();
  const log = SqliteEventLog.open(":memory:");
  const bus = new InProcessEventBus<OfficeMessage>();
  const clock = manualClock();
  const projection = new OfficeProjection({ log, bus, clock, roster: testRoster });
  projection.start();
  const team = seatTeam(teamFrom(testRoster.agents()), new Map()).team;
  const modelRules = new ModelRules({
    store: SqliteModelApprovals.open(":memory:"),
    team,
    agents: () => projection.modelFacts(),
    liveSessions: () => projection.liveSessionIds(),
    projectOf: (sessionId) => projection.threadFacts(sessionId)?.project,
    bus,
    today: () => "2026-12-08",
  });
  modelRules.start();
  const app = buildOfficeApp({
    port,
    token: TOKEN,
    eventLog: log,
    record: recordActivity({ log, bus, clock }),
    projection,
    bus,
    writeLog: () => undefined,
    team,
    liveAuthTimeoutMs: 50,
    modelRules,
  });
  apps.push(app);
  await app.listen({ host: "127.0.0.1", port });
  const host = `127.0.0.1:${String(port)}`;
  const post = (body: object) =>
    app.inject({
      method: "POST",
      url: "/events",
      headers: { host, authorization: `Bearer ${TOKEN}` },
      payload: body,
    });
  const ask = (query: string, key = TOKEN) =>
    app.inject({
      method: "GET",
      url: `/model-approvals?${query}`,
      headers: { host, authorization: `Bearer ${key}` },
    });
  return { port, post, ask, modelRules };
}

afterEach(async () => {
  for (const app of apps.splice(0)) await app.close();
});

async function openWindow(port: number) {
  const socket = new WebSocket(`ws://127.0.0.1:${String(port)}/live`);
  const received: Record<string, unknown>[] = [];
  socket.addEventListener("message", (event) => {
    received.push(JSON.parse(String(event.data)) as Record<string, unknown>);
  });
  await new Promise((resolve) => {
    socket.addEventListener("open", resolve, { once: true });
  });
  socket.send(TOKEN);
  return { socket, received };
}

async function eventually(check: () => void, timeoutMs = 1_000): Promise<void> {
  const started = Date.now();
  for (;;) {
    try {
      check();
      return;
    } catch (error) {
      if (Date.now() - started > timeoutMs) throw error;
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
  }
}

const opusStart = () =>
  makeEvent("session_started", {
    agentId: "builder",
    sessionId: "s9",
    project: "next-game",
    model: "claude-opus-5-5",
  });

describe("the model rule in a window", () => {
  it("sends the approvals and alerts with the snapshot", async () => {
    const { port } = await setup();
    const { received } = await openWindow(port);
    await eventually(() => {
      expect(received[0]).toMatchObject({
        type: "snapshot",
        modelRules: { approvals: [], alerts: [], sessions: {} },
      });
    });
  });

  it("A session switched model: tells every window about the alert", async () => {
    const { port, post } = await setup();
    const { received } = await openWindow(port);
    await eventually(() => {
      expect(received[0]).toMatchObject({ type: "snapshot" });
    });
    await post(opusStart());
    await eventually(() => {
      expect(received).toContainEqual({
        type: "model_rules",
        approvals: [],
        alerts: [
          {
            agentId: "builder",
            model: "claude-opus-5-5",
            where: "session",
            runs: "local",
            sessionId: "s9",
            project: "next-game",
          },
        ],
        sessions: { builder: "s9" },
      });
    });
  });

  it("Allow for this thread, then Remove, from the window", async () => {
    const { port, post, modelRules } = await setup();
    await post(opusStart());
    const { socket } = await openWindow(port);
    await eventually(() => {
      expect(modelRules.view().alerts).toHaveLength(1);
    });
    socket.send(
      JSON.stringify({
        type: "model_approve",
        agentId: "builder",
        model: "claude-opus-5-5",
        scope: "thread",
      }),
    );
    await eventually(() => {
      expect(modelRules.view()).toEqual({
        approvals: [{ scope: "thread", key: "s9", model: "claude-opus-5-5", approvedOn: "2026-12-08" }],
        alerts: [],
        sessions: { builder: "s9" },
      });
    });
    socket.send(
      JSON.stringify({
        type: "model_remove",
        scope: "thread",
        key: "s9",
        model: "claude-opus-5-5",
      }),
    );
    await eventually(() => {
      expect(modelRules.view().approvals).toEqual([]);
    });
  });

  it("Allow for the project reaches a later thread of that project too", async () => {
    const { port, post, modelRules } = await setup();
    await post(opusStart());
    const { socket } = await openWindow(port);
    await eventually(() => {
      expect(modelRules.view().alerts).toHaveLength(1);
    });
    socket.send(
      JSON.stringify({
        type: "model_approve",
        agentId: "builder",
        model: "claude-opus-5-5",
        scope: "project",
      }),
    );
    await eventually(() => {
      expect(modelRules.view().approvals[0]).toMatchObject({ scope: "project", key: "next-game" });
    });
  });

  it("ignores an approval for a model that is not an open alert", async () => {
    const { port, modelRules } = await setup();
    const { socket } = await openWindow(port);
    socket.send(
      JSON.stringify({
        type: "model_approve",
        agentId: "builder",
        model: "claude-fable-5-2",
        scope: "agent",
      }),
    );
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(modelRules.view().approvals).toEqual([]);
  });
});

describe("GET /model-approvals (for the hook that asks before a bigger model)", () => {
  it("says whether an agent may use a model", async () => {
    const { ask, modelRules, post } = await setup();
    expect((await ask("agent=builder&model=claude-sonnet-5-5")).json()).toEqual({ approved: true });
    expect((await ask("agent=builder&model=claude-opus-5-5")).json()).toEqual({ approved: false });
    await post(opusStart());
    modelRules.approveNote("builder", "claude-opus-5-5", "agent");
    expect((await ask("agent=builder&model=claude-opus-5-5-20261201")).json()).toEqual({ approved: true });
  });

  it("a thread approval applies only when the hook names that thread", async () => {
    const { ask, modelRules, post } = await setup();
    await post(opusStart());
    modelRules.approveNote("builder", "claude-opus-5-5", "thread");
    const model = "model=claude-opus-5-5";
    expect((await ask(`agent=builder&${model}&session=s9`)).json()).toEqual({ approved: true });
    expect((await ask(`agent=builder&${model}&session=other`)).json()).toEqual({ approved: false });
    // The office cannot tell which thread: it asks.
    expect((await ask(`agent=builder&${model}`)).json()).toEqual({ approved: false });
  });

  it("a project approval applies only when the hook names that project", async () => {
    const { ask, modelRules, post } = await setup();
    await post(opusStart());
    modelRules.approveNote("builder", "claude-opus-5-5", "project");
    const query = "agent=reviewer&model=claude-opus-5-5";
    expect((await ask(`${query}&project=next-game`)).json()).toEqual({ approved: true });
    expect((await ask(`${query}&project=elsewhere`)).json()).toEqual({ approved: false });
    expect((await ask(query)).json()).toEqual({ approved: false });
  });

  it("refuses without the key, and refuses names that are not plain", async () => {
    const { ask } = await setup();
    expect((await ask("agent=builder&model=claude-opus-5-5", "wrong")).statusCode).toBe(401);
    expect((await ask("agent=builder&model=<b>")).statusCode).toBe(400);
    expect((await ask("agent=../x&model=claude-opus-5-5")).statusCode).toBe(400);
    expect((await ask("agent=builder")).statusCode).toBe(400);
    expect((await ask("agent=builder&model=claude-opus-5-5&session=<x>")).statusCode).toBe(400);
    expect((await ask("agent=builder&model=claude-opus-5-5&project=%3Cx%3E")).statusCode).toBe(400);
  });
});

describe("parseModelAction", () => {
  const approve = { type: "model_approve", agentId: "builder", model: "claude-opus-5-5", scope: "thread" };

  it("reads an approve with its reach", () => {
    expect(parseModelAction(JSON.stringify(approve))).toEqual({
      action: "approve",
      agentId: "builder",
      model: "claude-opus-5-5",
      scope: "thread",
    });
  });

  it("reads a remove with the reach and key it names", () => {
    const remove = { type: "model_remove", scope: "project", key: "next-game", model: "claude-opus-5-5" };
    expect(parseModelAction(JSON.stringify(remove))).toEqual({
      action: "remove",
      scope: "project",
      key: "next-game",
      model: "claude-opus-5-5",
    });
  });

  it("ignores anything else", () => {
    expect(parseModelAction(JSON.stringify({ ...approve, scope: "everyone" }))).toBeUndefined();
    expect(parseModelAction(JSON.stringify({ ...approve, scope: undefined }))).toBeUndefined();
    expect(parseModelAction(JSON.stringify({ ...approve, model: "<script>" }))).toBeUndefined();
    expect(parseModelAction(JSON.stringify({ ...approve, agentId: 7 }))).toBeUndefined();
    expect(parseModelAction(JSON.stringify({ ...approve, type: "answer" }))).toBeUndefined();
    expect(
      parseModelAction(
        JSON.stringify({ type: "model_remove", scope: "thread", key: "<x>", model: "claude-opus-5-5" }),
      ),
    ).toBeUndefined();
    expect(parseModelAction("not json")).toBeUndefined();
  });
});
