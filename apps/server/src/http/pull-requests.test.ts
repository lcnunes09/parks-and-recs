import { seatTeam, teamFrom, type PullRequestReading } from "@parks-and-recs/core";
import { afterEach, describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { SqliteEventLog } from "../event-log/sqlite-event-log.ts";
import { OfficeProjection } from "../projection/office-projection.ts";
import { recordActivity } from "../record-activity.ts";
import { MINUTE, makeEvent, manualClock, testRoster } from "../test-support/events.ts";
import { freePort } from "../test-support/net.ts";
import { buildOfficeApp, type OfficeApp } from "./office-app.ts";

const TOKEN = "test-token-that-is-long-enough-0123456789";
const PR = "lcnunes09/parks-and-recs#300";
const apps: OfficeApp[] = [];
afterEach(async () => {
  for (const app of apps.splice(0)) await app.close();
});

async function setup() {
  const port = await freePort();
  const log = SqliteEventLog.open(":memory:");
  const bus = new InProcessEventBus<OfficeMessage>();
  const clock = manualClock();
  let reading: PullRequestReading = { status: "not_connected", records: [] };
  const projection = new OfficeProjection({
    log,
    bus,
    clock,
    roster: testRoster,
    featureNotes: {
      approvals: () => [],
      names: () => new Map(),
      merged: () =>
        new Set(
          reading.records.filter((r) => r.state === "merged").map((r) => `${r.repo}#${String(r.number)}`),
        ),
    },
  });
  projection.start();
  const record = recordActivity({ log, bus, clock });
  const app = buildOfficeApp({
    port,
    token: TOKEN,
    eventLog: log,
    record,
    projection,
    bus,
    writeLog: () => undefined,
    team: seatTeam(teamFrom(testRoster.agents()), new Map()).team,
    liveAuthTimeoutMs: 50,
    pullRequests: () => reading,
  });
  apps.push(app);
  await app.listen({ host: "127.0.0.1", port });
  return {
    port,
    record,
    clock,
    projection,
    bus,
    read(next: PullRequestReading) {
      reading = next;
      projection.refresh();
      bus.publish({ kind: "pull_requests_changed" });
    },
  };
}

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

describe("pull request state in a window (read-pr-state-for-phases)", () => {
  it("tells a new window how far GitHub can be trusted, with its first picture", async () => {
    const { port } = await setup();
    const { received } = await openWindow(port);
    await eventually(() => {
      expect(received[0]).toMatchObject({
        type: "snapshot",
        pullRequests: { status: "not_connected", records: [] },
      });
    });
  });

  it("a merge approves the step for every window, with no tap", async () => {
    const harness = await setup();
    const { port, record, clock, projection } = harness;
    record(makeEvent("session_finished", { workKind: "spec", feature: "x", pullRequest: PR }));
    clock.advance(MINUTE);
    projection.refresh();
    const { received } = await openWindow(port);
    await eventually(() => {
      expect((received[0]?.features as { waiting?: string }[])[0]?.waiting).toBe("spec");
    });

    harness.read({
      status: "connected",
      records: [{ repo: "lcnunes09/parks-and-recs", number: 300, branch: "x", state: "merged", at: 1 }],
    });

    await eventually(() => {
      expect(received.filter((m) => m.type === "pull_requests").at(-1)).toMatchObject({
        pullRequests: { status: "connected" },
      });
      const boards = received.filter((m) => m.type === "features");
      expect((boards.at(-1)?.features as { readyFor?: string }[])[0]?.readyFor).toBe("build");
    });
  });
});
