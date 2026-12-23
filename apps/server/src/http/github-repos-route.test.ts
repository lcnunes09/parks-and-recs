import { seatTeam, teamFrom, type PullRequestReading } from "@parks-and-recs/core";
import { afterEach, describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { SqliteEventLog } from "../event-log/sqlite-event-log.ts";
import { OfficeProjection } from "../projection/office-projection.ts";
import { recordActivity } from "../record-activity.ts";
import { manualClock, testRoster } from "../test-support/events.ts";
import { freePort } from "../test-support/net.ts";
import { buildOfficeApp, type OfficeApp } from "./office-app.ts";

const TOKEN = "test-token-that-is-long-enough-0123456789";
const DASHBOARD_TOKEN = "dashboard-test-key-long-enough-0123456789";
const apps: OfficeApp[] = [];

afterEach(async () => {
  for (const app of apps.splice(0)) await app.close();
});

const READING: PullRequestReading = {
  status: "connected",
  records: [{ repo: "me/office", number: 1, branch: "secret-branch", state: "open" }],
  repos: [
    { repo: "me/office", source: "clone", state: "read" },
    { repo: "me/game", source: "notes", state: "unreachable" },
  ],
  hasToken: true,
};

async function setup(withReading: boolean) {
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
    ...(withReading ? { pullRequests: () => READING } : {}),
  });
  apps.push(app);
  await app.listen({ host: "127.0.0.1", port });
  return (key?: string) =>
    fetch(`http://127.0.0.1:${String(port)}/github-repos`, {
      headers: key === undefined ? {} : { authorization: `Bearer ${key}` },
    });
}

describe("GET /github-repos (keep-github-reading-per-repository)", () => {
  it("tells which repositories the office reads, from where and how each went, and nothing else", async () => {
    const get = await setup(true);
    const answer = await get(TOKEN);
    expect(answer.status).toBe(200);
    expect(answer.headers.get("cache-control")).toBe("no-store");
    expect(await answer.json()).toEqual({ repos: READING.repos });
  });

  it("refuses everyone without the office key, and the read-only dashboard key too", async () => {
    const get = await setup(true);
    expect((await get()).status).toBe(401);
    expect((await get(DASHBOARD_TOKEN)).status).toBe(401);
  });

  it("is not there when the office reads no pull requests", async () => {
    const get = await setup(false);
    expect((await get(TOKEN)).status).toBe(404);
  });
});
