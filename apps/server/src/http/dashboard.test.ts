import { seatTeam, teamFrom } from "@parks-and-recs/core";
import { afterEach, describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { SqliteEventLog } from "../event-log/sqlite-event-log.ts";
import { ModelRules } from "../models/model-rules.ts";
import { SqliteModelApprovals } from "../models/sqlite-model-approvals.ts";
import { OfficeProjection } from "../projection/office-projection.ts";
import { QuestionDesk } from "../questions/question-desk.ts";
import { recordActivity } from "../record-activity.ts";
import { makeEvent, manualClock, testRoster } from "../test-support/events.ts";
import { freePort } from "../test-support/net.ts";
import { buildOfficeApp, type OfficeApp } from "./office-app.ts";

const TOKEN = "test-token-that-is-long-enough-0123456789";
const DASHBOARD_TOKEN = "dashboard-test-key-long-enough-0123456789";
const apps: OfficeApp[] = [];

afterEach(async () => {
  for (const app of apps.splice(0)) await app.close();
});

/** A full office (questions and model rule on), so every route the dashboard key must NOT open exists. */
async function setup({ withDashboardKey = true } = {}) {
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
    today: () => "2026-12-07",
  });
  modelRules.start();
  let next = 0;
  const questions = new QuestionDesk({ newId: () => `q${String(++next)}`, now: () => clock.now().getTime() });
  const app = buildOfficeApp({
    port,
    token: TOKEN,
    ...(withDashboardKey ? { dashboardToken: DASHBOARD_TOKEN } : {}),
    eventLog: log,
    record: recordActivity({ log, bus, clock }),
    projection,
    bus,
    writeLog: () => undefined,
    team,
    liveAuthTimeoutMs: 200,
    questions,
    modelRules,
    answerWaitMs: 10,
  });
  apps.push(app);
  await app.listen({ host: "127.0.0.1", port });
  const host = `127.0.0.1:${String(port)}`;
  const call = (method: "GET" | "POST" | "OPTIONS", url: string, key?: string, extra: object = {}) =>
    app.inject({
      method,
      url,
      headers: { host, ...(key !== undefined ? { authorization: `Bearer ${key}` } : {}), ...extra },
      ...(method === "POST" ? { payload: {} } : {}),
    });
  return { app, port, host, log, call };
}

describe("the dashboard", () => {
  it("answers the dashboard key with the summary, never cached", async () => {
    const { call } = await setup();
    const response = await call("GET", "/dashboard", DASHBOARD_TOKEN);
    expect(response.statusCode).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.json()).toMatchObject({ type: "snapshot", questionCount: 0 });
  });

  it.each([
    ["no key", undefined],
    ["a wrong key", "w".repeat(43)],
    ["the office key", TOKEN],
  ])("refuses %s", async (_name, key) => {
    const { call } = await setup();
    const response = await call("GET", "/dashboard", key);
    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({ error: "not allowed" });
  });

  it("refuses everyone when no dashboard key was given (fails closed)", async () => {
    const { call } = await setup({ withDashboardKey: false });
    expect((await call("GET", "/dashboard", DASHBOARD_TOKEN)).statusCode).toBe(401);
    expect((await call("GET", "/dashboard", TOKEN)).statusCode).toBe(401);
  });

  it("refuses another host name before looking at the key (DNS rebinding)", async () => {
    const { app } = await setup();
    const response = await app.inject({
      method: "GET",
      url: "/dashboard",
      headers: { host: "evil.example:4317", authorization: `Bearer ${DASHBOARD_TOKEN}` },
    });
    expect(response.statusCode).toBe(403);
  });

  it("gives no other website permission to read it (no CORS)", async () => {
    const { call } = await setup();
    const origin = { origin: "https://evil.example", "access-control-request-method": "GET" };
    const preflight = await call("OPTIONS", "/dashboard", undefined, origin);
    expect(preflight.headers["access-control-allow-origin"]).toBeUndefined();
    const read = await call("GET", "/dashboard", DASHBOARD_TOKEN, { origin: "https://evil.example" });
    expect(read.headers["access-control-allow-origin"]).toBeUndefined();
  });
});

describe("the dashboard key only reads", () => {
  it.each([
    ["POST", "/events"],
    ["POST", "/questions"],
    ["GET", "/questions/q1/answer"],
    ["GET", "/model-approvals?agent=builder&model=claude-opus-5-5"],
  ] as const)("is refused on %s %s", async (method, url) => {
    const { call } = await setup();
    const response = await call(method, url, DASHBOARD_TOKEN);
    expect(response.statusCode).toBe(401);
  });

  it("records nothing when it tries to send a note", async () => {
    const { app, host, log } = await setup();
    await app.inject({
      method: "POST",
      url: "/events",
      headers: { host, authorization: `Bearer ${DASHBOARD_TOKEN}` },
      payload: makeEvent("prompt_received"),
    });
    expect([...log.replay()]).toEqual([]);
  });

  it("cannot open the office window", async () => {
    const { port } = await setup();
    const socket = new WebSocket(`ws://127.0.0.1:${String(port)}/live`);
    const received: unknown[] = [];
    socket.addEventListener("message", (event) => received.push(event.data));
    const closed = new Promise<number>((resolve) => {
      socket.addEventListener("close", (event) => {
        resolve(event.code);
      });
    });
    await new Promise((resolve) => {
      socket.addEventListener("open", resolve, { once: true });
    });
    socket.send(DASHBOARD_TOKEN);
    expect(await closed).toBe(1008);
    expect(received).toEqual([]);
  });
});
