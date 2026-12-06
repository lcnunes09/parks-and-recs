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
    agents: () => projection.snapshot(),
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
  makeEvent("session_started", { agentId: "builder", sessionId: "s9", model: "claude-opus-5-5" });

describe("the model rule in a window", () => {
  it("sends the approvals and alerts with the snapshot", async () => {
    const { port } = await setup();
    const { received } = await openWindow(port);
    await eventually(() => {
      expect(received[0]).toMatchObject({ type: "snapshot", modelRules: { approvals: [], alerts: [] } });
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
        alerts: [{ agentId: "builder", model: "claude-opus-5-5", where: "session" }],
      });
    });
  });

  it("Approve from the alert and Remove, from the window", async () => {
    const { port, post, modelRules } = await setup();
    await post(opusStart());
    const { socket } = await openWindow(port);
    await eventually(() => {
      expect(modelRules.view().alerts).toHaveLength(1);
    });
    socket.send(JSON.stringify({ type: "model_approve", agentId: "builder", model: "claude-opus-5-5" }));
    await eventually(() => {
      expect(modelRules.view()).toEqual({
        approvals: [{ agentId: "builder", model: "claude-opus-5-5", approvedOn: "2026-12-08" }],
        alerts: [],
      });
    });
    socket.send(JSON.stringify({ type: "model_remove", agentId: "builder", model: "claude-opus-5-5" }));
    await eventually(() => {
      expect(modelRules.view().approvals).toEqual([]);
    });
  });

  it("ignores an approval for a model that is not an open alert", async () => {
    const { port, modelRules } = await setup();
    const { socket } = await openWindow(port);
    socket.send(JSON.stringify({ type: "model_approve", agentId: "builder", model: "claude-fable-5-2" }));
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
    modelRules.approveAlert("builder", "claude-opus-5-5");
    expect((await ask("agent=builder&model=claude-opus-5-5-20261201")).json()).toEqual({ approved: true });
  });

  it("refuses without the key, and refuses names that are not plain", async () => {
    const { ask } = await setup();
    expect((await ask("agent=builder&model=claude-opus-5-5", "wrong")).statusCode).toBe(401);
    expect((await ask("agent=builder&model=<b>")).statusCode).toBe(400);
    expect((await ask("agent=../x&model=claude-opus-5-5")).statusCode).toBe(400);
    expect((await ask("agent=builder")).statusCode).toBe(400);
  });
});

describe("parseModelAction", () => {
  it("reads approve and remove, and nothing else", () => {
    const good = { type: "model_approve", agentId: "builder", model: "claude-opus-5-5" };
    expect(parseModelAction(JSON.stringify(good))).toEqual({
      action: "approve",
      agentId: "builder",
      model: "claude-opus-5-5",
    });
    expect(parseModelAction(JSON.stringify({ ...good, type: "model_remove" }))).toEqual({
      action: "remove",
      agentId: "builder",
      model: "claude-opus-5-5",
    });
    expect(parseModelAction(JSON.stringify({ ...good, model: "<script>" }))).toBeUndefined();
    expect(parseModelAction(JSON.stringify({ ...good, agentId: 7 }))).toBeUndefined();
    expect(parseModelAction(JSON.stringify({ ...good, type: "answer" }))).toBeUndefined();
    expect(parseModelAction("not json")).toBeUndefined();
  });
});
