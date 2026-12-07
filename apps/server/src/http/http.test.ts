import { afterEach, describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { SqliteEventLog } from "../event-log/sqlite-event-log.ts";
import { OfficeProjection } from "../projection/office-projection.ts";
import { recordActivity } from "../record-activity.ts";
import { makeEvent, manualClock, testRoster } from "../test-support/events.ts";
import { buildOfficeApp, type OfficeApp, type RequestLogLine } from "./office-app.ts";

const PORT = 4317;
const TOKEN = "test-token-that-is-long-enough-0123456789";
const DASHBOARD_TOKEN = "dashboard-test-key-long-enough-0123456789";
const GOOD_HEADERS = { host: `127.0.0.1:${PORT}`, authorization: `Bearer ${TOKEN}` };

const apps: OfficeApp[] = [];
function setup() {
  const log = SqliteEventLog.open(":memory:");
  const bus = new InProcessEventBus<OfficeMessage>();
  const clock = manualClock();
  const projection = new OfficeProjection({ log, bus, clock, roster: testRoster });
  projection.start();
  const logLines: RequestLogLine[] = [];
  const app = buildOfficeApp({
    port: PORT,
    token: TOKEN,
    dashboardToken: DASHBOARD_TOKEN,
    eventLog: log,
    record: recordActivity({ log, bus, clock }),
    projection,
    bus,
    writeLog: (line) => logLines.push(line),
    team: [],
  });
  apps.push(app);
  return { app, log, logLines };
}

afterEach(async () => {
  for (const app of apps.splice(0)) await app.close();
});

const postEvent = (app: OfficeApp, body: unknown, headers: Record<string, string> = GOOD_HEADERS) =>
  app.inject({ method: "POST", url: "/events", headers, payload: body as object });

describe("who may talk to the office", () => {
  it("limits the dashboard credential to the sanitized dashboard", async () => {
    const { app } = setup();
    const dashboardHeaders = { ...GOOD_HEADERS, authorization: `Bearer ${DASHBOARD_TOKEN}` };
    const response = await app.inject({ method: "GET", url: "/dashboard", headers: dashboardHeaders });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      type: "snapshot",
      agents: [
        { agentId: "builder", state: "idle" },
        { agentId: "reviewer", state: "idle" },
      ],
      team: [],
      questionCount: 0,
    });
    expect((await app.inject({ method: "GET", url: "/dashboard", headers: GOOD_HEADERS })).statusCode).toBe(
      401,
    );
    expect((await postEvent(app, makeEvent("prompt_received"), dashboardHeaders)).statusCode).toBe(401);
  });
  it("refuses a note without the key, and records nothing", async () => {
    const { app, log } = setup();
    const response = await postEvent(app, makeEvent("prompt_received"), { host: GOOD_HEADERS.host });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({ error: "not allowed" });
    expect([...log.replay()]).toEqual([]);
  });

  it("refuses a wrong key with exactly the same answer as a missing key", async () => {
    const { app } = setup();
    const missing = await postEvent(app, makeEvent("prompt_received"), { host: GOOD_HEADERS.host });
    const wrong = await postEvent(app, makeEvent("prompt_received"), {
      host: GOOD_HEADERS.host,
      authorization: "Bearer not-the-key",
    });

    expect(wrong.statusCode).toBe(missing.statusCode);
    expect(wrong.body).toBe(missing.body);
  });

  it("refuses a request addressed to another host name (blocks DNS rebinding from web pages)", async () => {
    const { app } = setup();
    const response = await postEvent(app, makeEvent("prompt_received"), {
      ...GOOD_HEADERS,
      host: `evil.example:${PORT}`,
    });

    expect(response.statusCode).toBe(403);
  });

  it("accepts localhost as well as 127.0.0.1", async () => {
    const { app } = setup();
    const response = await postEvent(app, makeEvent("prompt_received"), {
      ...GOOD_HEADERS,
      host: `localhost:${PORT}`,
    });

    expect(response.statusCode).toBe(202);
  });

  it("refuses a message larger than any real note, without reading it all", async () => {
    const { app } = setup();
    const huge = { ...makeEvent("prompt_received"), padding: "x".repeat(5_000) };

    expect((await postEvent(app, huge)).statusCode).toBe(413);
  });
});

describe("POST /events", () => {
  it("records a good note and answers accepted", async () => {
    const { app, log } = setup();
    const event = makeEvent("tool_started", { tool: "Bash" });

    const response = await postEvent(app, event);

    expect(response.statusCode).toBe(202);
    expect(response.json()).toEqual({ status: "accepted" });
    expect([...log.replay()]).toEqual([event]);
  });

  it("answers accepted for the same note twice, but keeps it once", async () => {
    const { app, log } = setup();
    const event = makeEvent("prompt_received");

    await postEvent(app, event);
    const second = await postEvent(app, event);

    expect(second.statusCode).toBe(202);
    expect([...log.replay()]).toHaveLength(1);
  });

  it("refuses a note whose status line looks like a key, without repeating it", async () => {
    const { app, log } = setup();
    // Built at run time so secret scanners do not flag this test file.
    const secret = ["sk", "test", "a1b2c3d4".repeat(4)].join("-");
    const response = await postEvent(app, makeEvent("prompt_received", { label: secret }));

    expect(response.statusCode).toBe(400);
    expect(response.body).not.toContain(secret);
    expect(response.json()).toMatchObject({ errors: [{ field: "label" }] });
    expect([...log.replay()]).toEqual([]);
  });

  it("logs only the type, agent and outcome, never the note itself", async () => {
    const { app, logLines } = setup();
    await postEvent(app, makeEvent("prompt_received", { label: "Reading the plan" }));

    expect(logLines).toEqual([{ type: "prompt_received", agentId: "builder", outcome: "recorded" }]);
  });
});

describe("GET /health", () => {
  it("answers OK without a key and without any agent data", async () => {
    const { app } = setup();
    const response = await app.inject({
      method: "GET",
      url: "/health",
      headers: { host: GOOD_HEADERS.host },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: "ok" });
  });

  it("answers not OK when the history cannot be read", async () => {
    const { app, log } = setup();
    log.close();
    const response = await app.inject({
      method: "GET",
      url: "/health",
      headers: { host: GOOD_HEADERS.host },
    });

    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({ status: "unavailable" });
  });
});
