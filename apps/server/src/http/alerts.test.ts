import { ALERTS_ON, seatTeam, teamFrom } from "@parks-and-recs/core";
import { afterEach, describe, expect, it } from "vitest";
import { AlertSettings } from "../alerts/alert-settings.ts";
import { SqliteAlertBook } from "../alerts/sqlite-alert-book.ts";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { SqliteEventLog } from "../event-log/sqlite-event-log.ts";
import { OfficeProjection } from "../projection/office-projection.ts";
import { recordActivity } from "../record-activity.ts";
import { manualClock, testRoster } from "../test-support/events.ts";
import { freePort } from "../test-support/net.ts";
import { parseAlertsMessage } from "./live-window.ts";
import { buildOfficeApp, type OfficeApp } from "./office-app.ts";

const TOKEN = "test-token-that-is-long-enough-0123456789";
const apps: OfficeApp[] = [];
afterEach(async () => {
  for (const app of apps.splice(0)) await app.close();
});

async function setup() {
  const port = await freePort();
  const log = SqliteEventLog.open(":memory:");
  const bus = new InProcessEventBus<OfficeMessage>();
  const clock = manualClock();
  const projection = new OfficeProjection({ log, bus, clock, roster: testRoster });
  projection.start();
  const alerts = new AlertSettings({ book: SqliteAlertBook.open(":memory:"), bus });
  const app = buildOfficeApp({
    port,
    token: TOKEN,
    eventLog: log,
    record: recordActivity({ log, bus, clock }),
    projection,
    bus,
    writeLog: () => undefined,
    team: seatTeam(teamFrom(testRoster.agents()), new Map()).team,
    liveAuthTimeoutMs: 50,
    alerts,
  });
  apps.push(app);
  await app.listen({ host: "127.0.0.1", port });
  return { port, alerts };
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

describe("Needs you alert switches in a window (spec: needs-you-alert, Turn each part off)", () => {
  it("a window gets the switches with its first picture", async () => {
    const { port } = await setup();
    const { received } = await openWindow(port);
    await eventually(() => {
      expect(received[0]).toMatchObject({ type: "snapshot", alerts: ALERTS_ON });
    });
  });

  it("Every screen follows: a switch turned off in one window reaches every window", async () => {
    const { port, alerts } = await setup();
    const laptop = await openWindow(port);
    const phone = await openWindow(port);
    await eventually(() => {
      expect(phone.received[0]).toMatchObject({ type: "snapshot" });
    });
    const off = { ...ALERTS_ON, pixel: false };
    laptop.socket.send(JSON.stringify({ type: "alerts", alerts: off }));
    await eventually(() => {
      expect(phone.received).toContainEqual({ type: "alerts", alerts: off });
      expect(laptop.received).toContainEqual({ type: "alerts", alerts: off });
    });
    expect(alerts.view()).toEqual(off);
  });

  it("ignores anything that is not exactly four switches", async () => {
    const { port, alerts } = await setup();
    const { socket } = await openWindow(port);
    socket.send(JSON.stringify({ type: "alerts", alerts: { ...ALERTS_ON, lantern: false, extra: 1 } }));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(alerts.view()).toEqual(ALERTS_ON);
  });
});

describe("parseAlertsMessage", () => {
  it("reads the switches and nothing else", () => {
    expect(parseAlertsMessage(JSON.stringify({ type: "alerts", alerts: ALERTS_ON }))).toEqual(ALERTS_ON);
    expect(parseAlertsMessage(JSON.stringify({ type: "walk", alerts: ALERTS_ON }))).toBeUndefined();
    expect(parseAlertsMessage(JSON.stringify({ type: "alerts", alerts: { lantern: true } }))).toBeUndefined();
    expect(parseAlertsMessage("not json")).toBeUndefined();
  });
});
