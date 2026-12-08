import { seatTeam, teamFrom } from "@parks-and-recs/core";
import { afterEach, describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { SqliteEventLog } from "../event-log/sqlite-event-log.ts";
import { OfficeProjection } from "../projection/office-projection.ts";
import { recordActivity } from "../record-activity.ts";
import { manualClock, testRoster } from "../test-support/events.ts";
import { freePort } from "../test-support/net.ts";
import { buildOfficeApp, type OfficeApp, type OfficeAppDeps } from "./office-app.ts";

const TOKEN = "test-token-that-is-long-enough-0123456789";
const DASHBOARD_TOKEN = "dashboard-test-key-long-enough-0123456789";
const apps: OfficeApp[] = [];

afterEach(async () => {
  for (const app of apps.splice(0)) await app.close();
});

async function setup(updates?: OfficeAppDeps["updates"]) {
  const port = await freePort();
  const log = SqliteEventLog.open(":memory:");
  const bus = new InProcessEventBus<OfficeMessage>();
  const clock = manualClock();
  const projection = new OfficeProjection({ log, bus, clock, roster: testRoster });
  projection.start();
  const app = buildOfficeApp({
    port,
    token: TOKEN,
    dashboardToken: DASHBOARD_TOKEN,
    eventLog: log,
    record: recordActivity({ log, bus, clock }),
    projection,
    bus,
    writeLog: () => undefined,
    team: seatTeam(teamFrom(testRoster.agents()), new Map()).team,
    ...(updates !== undefined ? { updates } : {}),
  });
  apps.push(app);
  await app.listen({ host: "127.0.0.1", port });
  return (key?: string) =>
    fetch(`http://127.0.0.1:${String(port)}/update-status`, {
      headers: key === undefined ? {} : { authorization: `Bearer ${key}` },
    });
}

describe("GET /update-status (automatic-updates)", () => {
  const quiet = { idleForMs: 600_000, approvalOpen: false };

  it("hands the updater's last status to the office, with how quiet it is, and never caches it", async () => {
    const get = await setup({ status: () => ({ state: "up_to_date" }), quiet: () => quiet });
    const answer = await get(TOKEN);
    expect(answer.status).toBe(200);
    expect(answer.headers.get("cache-control")).toBe("no-store");
    expect(await answer.json()).toEqual({ status: { state: "up_to_date" }, quiet });
  });

  it("says null, not an error, before the updater has checked once", async () => {
    const get = await setup({ status: () => undefined, quiet: () => quiet });
    expect(await (await get(TOKEN)).json()).toEqual({ status: null, quiet });
  });

  it("refuses everyone without the office key, and the read-only dashboard key too", async () => {
    const get = await setup({ status: () => ({}), quiet: () => quiet });
    expect((await get()).status).toBe(401);
    expect((await get("wrong-key-wrong-key-wrong-key-0123456789")).status).toBe(401);
    expect((await get(DASHBOARD_TOKEN)).status).toBe(401);
  });

  it("is not there when the office has no update status to show", async () => {
    const get = await setup();
    expect((await get(TOKEN)).status).toBe(404);
  });
});
