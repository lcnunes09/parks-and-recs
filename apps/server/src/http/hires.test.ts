import { afterEach, describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { SqliteEventLog } from "../event-log/sqlite-event-log.ts";
import type { HireDesk, LocalIntroduceResult } from "../hires/hire-desk.ts";
import { OfficeProjection } from "../projection/office-projection.ts";
import { recordActivity } from "../record-activity.ts";
import { manualClock, testRoster } from "../test-support/events.ts";
import { buildOfficeApp, type OfficeApp } from "./office-app.ts";

const PORT = 4318;
const TOKEN = "test-token-that-is-long-enough-0123456789";
const HEADERS = { host: `127.0.0.1:${PORT}`, authorization: `Bearer ${TOKEN}` };

const apps: OfficeApp[] = [];
afterEach(async () => {
  for (const app of apps.splice(0)) await app.close();
});

function setup() {
  const calls: string[] = [];
  const introduceResult = { value: "taken" as LocalIntroduceResult };
  const desk = {
    view: () => ({ waiting: [], hired: [], strangers: ["mystery"], stillReporting: [] }),
    introduce: (intro: { agentId: string }) => (
      calls.push(`introduce ${intro.agentId}`),
      introduceResult.value
    ),
    hire: (id: string) => (calls.push(`hire ${id}`), "ok" as const),
    decline: (id: string) => (calls.push(`decline ${id}`), "ok" as const),
    letGo: (id: string) => (calls.push(`let-go ${id}`), "ok" as const),
    rename: (id: string, name: string) => (calls.push(`rename ${id} ${name}`), "ok" as const),
    changeLook: (id: string) => (calls.push(`look ${id}`), "ok" as const),
    setFunBudget: (id: string) => (calls.push(`fun ${id}`), "ok" as const),
    hireStranger: (id: string) => (calls.push(`hire-stranger ${id}`), "ok" as const),
    ignoreStranger: (id: string) => void calls.push(`ignore ${id}`),
  } as unknown as HireDesk;
  const log = SqliteEventLog.open(":memory:");
  const bus = new InProcessEventBus<OfficeMessage>();
  const clock = manualClock();
  const app = buildOfficeApp({
    port: PORT,
    token: TOKEN,
    eventLog: log,
    record: recordActivity({ log, bus, clock }),
    projection: new OfficeProjection({ log, bus, clock, roster: testRoster }),
    bus,
    writeLog: () => undefined,
    team: [],
    hires: desk,
  });
  apps.push(app);
  return { app, calls, introduceResult };
}

const introPayload = (extra: Record<string, unknown> = {}) => ({
  agentId: "playtester",
  name: "Playtester",
  title: "Game QA helper",
  runsOn: "local",
  model: "claude-sonnet-4-6",
  project: "sonctka-plays",
  ...extra,
});

describe("GET /hires and POST /hires (local introductions)", () => {
  it("needs the office key for both GET /hires and POST /hires", async () => {
    const { app, calls } = setup();

    const noKeyGet = await app.inject({ method: "GET", url: "/hires", headers: { host: HEADERS.host } });
    const noKeyPost = await app.inject({
      method: "POST",
      url: "/hires",
      headers: { host: HEADERS.host },
      payload: introPayload(),
    });

    expect(noKeyGet.statusCode).toBe(401);
    expect(noKeyPost.statusCode).toBe(401);
    expect(calls).toEqual([]);
  });

  it("lists the waiting requests, hires and strangers", async () => {
    const { app } = setup();

    const response = await app.inject({ method: "GET", url: "/hires", headers: HEADERS });

    expect(response.json()).toEqual({ waiting: [], hired: [], strangers: ["mystery"], stillReporting: [] });
  });

  it("accepts a valid local introduction with 202", async () => {
    const { app, calls } = setup();

    const response = await app.inject({
      method: "POST",
      url: "/hires",
      headers: HEADERS,
      payload: introPayload(),
    });

    expect(response.statusCode).toBe(202);
    expect(response.json()).toEqual({ status: "accepted" });
    expect(calls).toEqual(["introduce playtester"]);
  });

  it("refuses invalid payloads, markup, and secrets with 400 and fixed error reasons", async () => {
    const { app, calls } = setup();

    const badMarkup = await app.inject({
      method: "POST",
      url: "/hires",
      headers: HEADERS,
      payload: introPayload({ name: "<b>hidden-words</b>" }),
    });
    const secret = await app.inject({
      method: "POST",
      url: "/hires",
      headers: HEADERS,
      payload: introPayload({ title: "sk-ant-api03-1234567890abcdefghijklmnop" }),
    });
    const tooBig = await app.inject({
      method: "POST",
      url: "/hires",
      headers: HEADERS,
      payload: introPayload({ pad: "x".repeat(2500) }),
    });

    expect(badMarkup.statusCode).toBe(400);
    expect(badMarkup.body).not.toContain("hidden-words");
    expect(secret.statusCode).toBe(400);
    expect(secret.body).not.toContain("sk-ant-api03");
    expect(tooBig.statusCode).toBe(413);
    expect(calls).toEqual([]);
  });

  it("enforces MAX_INTRODUCTION_BYTES body limit including whitespace-padded payloads", async () => {
    const { app, calls } = setup();
    const padded = `${JSON.stringify(introPayload())}${" ".repeat(2100)}`;

    const response = await app.inject({
      method: "POST",
      url: "/hires",
      headers: { ...HEADERS, "content-type": "application/json" },
      payload: padded,
    });

    expect(response.statusCode).toBe(413);
    expect(calls).toEqual([]);
  });

  it("returns 409 when already known and 429 when the waiting queue is full", async () => {
    const { app, introduceResult } = setup();

    introduceResult.value = "already-known";
    const known = await app.inject({
      method: "POST",
      url: "/hires",
      headers: HEADERS,
      payload: introPayload(),
    });
    expect(known.statusCode).toBe(409);

    introduceResult.value = "too-many-waiting";
    const full = await app.inject({
      method: "POST",
      url: "/hires",
      headers: HEADERS,
      payload: introPayload(),
    });
    expect(full.statusCode).toBe(429);
  });

  it.each([
    { action: "hire" },
    { action: "decline" },
    { action: "rename", name: "Juno" },
    { action: "let-go" },
  ])("refuses HTTP owner mutation via POST /hires/:id: %j", async (body) => {
    const { app, calls } = setup();

    const response = await app.inject({
      method: "POST",
      url: "/hires/playtester",
      headers: HEADERS,
      payload: body,
    });

    expect(response.statusCode).toBe(404);
    expect(calls).toEqual([]);
  });
});
