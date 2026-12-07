import { afterEach, describe, expect, it } from "vitest";
import type { PlanLimits } from "@parks-and-recs/core";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { SqliteEventLog } from "../event-log/sqlite-event-log.ts";
import { OfficeProjection } from "../projection/office-projection.ts";
import { recordActivity } from "../record-activity.ts";
import { manualClock, testRoster } from "../test-support/events.ts";
import { buildOfficeApp, type OfficeApp } from "./office-app.ts";

const PORT = 4317;
const TOKEN = "test-token-that-is-long-enough-0123456789";
const HEADERS = { host: `127.0.0.1:${PORT}`, authorization: `Bearer ${TOKEN}` };

const apps: OfficeApp[] = [];
afterEach(async () => {
  for (const app of apps.splice(0)) await app.close();
});

function setup(withPlan = true) {
  const log = SqliteEventLog.open(":memory:");
  const bus = new InProcessEventBus<OfficeMessage>();
  const clock = manualClock();
  const projection = new OfficeProjection({ log, bus, clock, roster: testRoster });
  const saved: PlanLimits[] = [];
  const messages: OfficeMessage[] = [];
  bus.subscribe((message) => messages.push(message));
  const app = buildOfficeApp({
    port: PORT,
    token: TOKEN,
    eventLog: log,
    record: recordActivity({ log, bus, clock }),
    projection,
    bus,
    writeLog: () => undefined,
    team: [],
    ...(withPlan
      ? {
          plan: {
            view: () => ({ line: true }),
            save: (limits: PlanLimits) => {
              saved.push(limits);
            },
          },
        }
      : {}),
  });
  apps.push(app);
  return { app, saved, messages };
}

const postPlan = (app: OfficeApp, body: unknown, headers: Record<string, string> = HEADERS) =>
  app.inject({ method: "POST", url: "/plan", headers, payload: body as object });

const LIMITS = { fiveHour: { usedPercent: 42, resetsAt: 1_800_000_000 } };

describe("POST /plan (spec: The office's status line)", () => {
  it("keeps the reading and tells the windows", async () => {
    const { app, saved, messages } = setup();
    const response = await postPlan(app, LIMITS);
    expect(response.statusCode).toBe(204);
    expect(saved).toEqual([LIMITS]);
    expect(messages).toContainEqual({ kind: "plan_changed" });
  });

  it("keeps only the two limits: anything else in the body is dropped (Nothing else leaves)", async () => {
    const { app, saved } = setup();
    await postPlan(app, { ...LIMITS, cwd: "/home/me/secret", model: "claude-opus-5-5" });
    expect(saved).toEqual([LIMITS]);
  });

  it("refuses a reading without the office's key", async () => {
    const { app, saved } = setup();
    const response = await postPlan(app, LIMITS, { host: HEADERS.host });
    expect(response.statusCode).toBe(401);
    expect(saved).toEqual([]);
  });

  it("refuses numbers out of range", async () => {
    const { app, saved } = setup();
    const response = await postPlan(app, { fiveHour: { usedPercent: 140, resetsAt: 1_800_000_000 } });
    expect(response.statusCode).toBe(400);
    expect(saved).toEqual([]);
  });

  it("has no /plan when the office keeps no plan meter", async () => {
    const { app } = setup(false);
    expect((await postPlan(app, LIMITS)).statusCode).toBe(404);
  });
});
