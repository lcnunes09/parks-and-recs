import { afterEach, describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { SqliteEventLog } from "../event-log/sqlite-event-log.ts";
import type { HireDesk } from "../hires/hire-desk.ts";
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
  const result = { value: "ok" as "ok" | "not-found" | "too-many-hired" | "name-taken" };
  const desk = {
    view: () => ({ waiting: [], hired: [], strangers: ["mystery"], stillReporting: [] }),
    hire: (id: string) => (calls.push(`hire ${id}`), result.value),
    decline: (id: string) => (calls.push(`decline ${id}`), result.value),
    letGo: (id: string) => (calls.push(`let-go ${id}`), result.value),
    rename: (id: string, name: string) => (calls.push(`rename ${id} ${name}`), result.value),
    changeLook: (id: string, look: { style?: string }) => (
      calls.push(`look ${id} ${look.style ?? ""}`),
      result.value
    ),
    setFunBudget: (id: string, on: boolean) => (calls.push(`fun ${id} ${String(on)}`), result.value),
    hireStranger: (id: string) => (calls.push(`hire-stranger ${id}`), result.value),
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
  return { app, calls, result };
}
const post = (app: OfficeApp, id: string, body: unknown, headers: Record<string, string> = HEADERS) =>
  app.inject({ method: "POST", url: `/hires/${id}`, headers, payload: body as object });

describe("the hires routes (the owner's answers)", () => {
  it("need the office key", async () => {
    const { app, calls } = setup();

    const noKey = await app.inject({ method: "GET", url: "/hires", headers: { host: HEADERS.host } });
    const answer = await post(app, "wren", { action: "hire" }, { host: HEADERS.host });

    expect(noKey.statusCode).toBe(401);
    expect(answer.statusCode).toBe(401);
    expect(calls).toEqual([]);
  });

  it("list the waiting requests, hires and strangers", async () => {
    const { app } = setup();

    const response = await app.inject({ method: "GET", url: "/hires", headers: HEADERS });

    expect(response.json()).toEqual({ waiting: [], hired: [], strangers: ["mystery"], stillReporting: [] });
  });

  it.each([
    [{ action: "hire" }, "hire wren"],
    [{ action: "decline" }, "decline wren"],
    [{ action: "let-go" }, "let-go wren"],
    [{ action: "rename", name: "Juno" }, "rename wren Juno"],
    [{ action: "look", look: { style: "afro" } }, "look wren afro"],
    [{ action: "fun-budget", on: true }, "fun wren true"],
    [{ action: "hire-stranger" }, "hire-stranger wren"],
    [{ action: "ignore-stranger" }, "ignore wren"],
  ])("do what the owner asked: %j", async (body, expected) => {
    const { app, calls } = setup();

    const response = await post(app, "wren", body);

    expect(response.statusCode).toBe(204);
    expect(calls).toEqual([expected]);
  });

  it.each([
    ["an unknown action", { action: "fire-everyone" }],
    ["a name with markup", { action: "rename", name: "<b>x</b>" }],
    ["a look colour that is not a plain hex colour", { action: "look", look: { skin: "url(x)" } }],
    ["an unknown hair style", { action: "look", look: { style: "mohawk" } }],
    ["a fun budget that is not true or false", { action: "fun-budget", on: "yes" }],
  ])("refuse %s", async (_label, body) => {
    const { app, calls } = setup();

    expect((await post(app, "wren", body)).statusCode).toBe(400);
    expect(calls).toEqual([]);
  });

  it("refuse an agent id that is not a plain id", async () => {
    const { app } = setup();

    expect((await post(app, "Bad..Id", { action: "hire" })).statusCode).toBe(400);
  });

  it("say why a hire was not made, in fixed words", async () => {
    const { app, result } = setup();

    result.value = "too-many-hired";
    expect((await post(app, "wren", { action: "hire" })).statusCode).toBe(409);
    result.value = "name-taken";
    expect((await post(app, "wren", { action: "rename", name: "Leo" })).statusCode).toBe(409);
    result.value = "not-found";
    expect((await post(app, "wren", { action: "hire" })).statusCode).toBe(404);
  });
});
