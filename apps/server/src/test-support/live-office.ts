import { seatTeam, teamFrom } from "@parks-and-recs/core";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { SqliteEventLog } from "../event-log/sqlite-event-log.ts";
import { buildOfficeApp, type OfficeApp, type OfficeAppDeps } from "../http/office-app.ts";
import { OfficeProjection } from "../projection/office-projection.ts";
import { recordActivity } from "../record-activity.ts";
import { manualClock, testRoster } from "./events.ts";
import { freePort } from "./net.ts";

/** The key every test office uses. Long enough to pass the office's own check. */
export const TEST_TOKEN = "test-token-that-is-long-enough-0123456789";

/** The test roster's team, seated as the office would seat it. */
export const testTeam = seatTeam(
  teamFrom(testRoster.agents(), () => undefined),
  new Map(),
).team;

/**
 * A real office listening on a free local port, with an in-memory history, for tests of what windows see.
 * `extra` adds or replaces any of the office's parts. Close it with `app.close()`.
 */
export async function liveOffice(extra: Partial<OfficeAppDeps> = {}) {
  const port = await freePort();
  const log = SqliteEventLog.open(":memory:");
  const bus = new InProcessEventBus<OfficeMessage>();
  const clock = manualClock();
  const projection = new OfficeProjection({ log, bus, clock, roster: testRoster });
  projection.start();
  const app: OfficeApp = buildOfficeApp({
    port,
    token: TEST_TOKEN,
    eventLog: log,
    record: recordActivity({ log, bus, clock }),
    projection,
    bus,
    writeLog: () => undefined,
    team: testTeam,
    liveAuthTimeoutMs: 200,
    ...extra,
  });
  await app.listen({ host: "127.0.0.1", port });
  return { app, port, bus };
}

/** Opens a window on the office (Node's own WebSocket), sends the key, and records everything it is sent. */
export async function openLiveWindow(port: number, key = TEST_TOKEN) {
  const socket = new WebSocket(`ws://127.0.0.1:${String(port)}/live`);
  const received: Record<string, unknown>[] = [];
  socket.addEventListener("message", (event) => {
    received.push(JSON.parse(String(event.data)) as Record<string, unknown>);
  });
  await new Promise((resolve) => {
    socket.addEventListener("open", resolve, { once: true });
  });
  socket.send(key);
  return { socket, received };
}

/** Retries `check` until it passes or `timeoutMs` runs out (then throws its last error). */
export async function eventually(check: () => void, timeoutMs = 1_000): Promise<void> {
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
