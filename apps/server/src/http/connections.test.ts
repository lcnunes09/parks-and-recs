import { seatTeam, teamFrom } from "@parks-and-recs/core";
import { afterEach, describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { ConnectionSettings } from "../connections/connection-settings.ts";
import { SqliteEnvironmentBook } from "../connections/sqlite-environment-book.ts";
import { SqliteEventLog } from "../event-log/sqlite-event-log.ts";
import { OfficeProjection } from "../projection/office-projection.ts";
import { recordActivity } from "../record-activity.ts";
import { manualClock, testRoster } from "../test-support/events.ts";
import { freePort } from "../test-support/net.ts";
import { buildOfficeApp, type OfficeApp } from "./office-app.ts";
import { parseEnvironmentAdd } from "./live-window.ts";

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
  const connections = new ConnectionSettings({
    book: SqliteEnvironmentBook.open(":memory:"),
    bus,
    clock,
    sessions: () => [
      { project: "hub", runsIn: "cloud", cloudEnv: "lab-env", lastEventAt: clock.now().getTime() },
    ],
  });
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
    connections,
  });
  apps.push(app);
  await app.listen({ host: "127.0.0.1", port });
  return { port, connections };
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

/** The rows a message carries, read without trusting its shape. */
function rowsOf(message: Record<string, unknown> | undefined): readonly { label: string; state: string }[] {
  const connections = message?.connections as { rows?: { label: string; state: string }[] } | undefined;
  return connections?.rows ?? [];
}

describe("The Connections card from a window (connect-every-project)", () => {
  it("a window gets the rows with its first picture", async () => {
    const { port } = await setup();
    const { received } = await openWindow(port);
    await eventually(() => {
      const snapshot = received.find((m) => m.type === "snapshot");
      expect(rowsOf(snapshot).find((r) => r.label === "lab-env")?.state).toBe("not-on-list");
    });
  });

  it("Add to my list puts the environment on the list and every window gets the new rows", async () => {
    const { port, connections } = await setup();
    const { socket, received } = await openWindow(port);
    await eventually(() => {
      expect(received.some((m) => m.type === "snapshot")).toBe(true);
    });
    socket.send(JSON.stringify({ type: "environment_add", name: "lab-env" }));
    await eventually(() => {
      const change = received.find((m) => m.type === "connections");
      expect(rowsOf(change).find((r) => r.label === "lab-env")?.state).toBe("connected");
    });
    expect(connections.view().rows.find((r) => r.label === "lab-env")?.state).toBe("connected");
  });

  it("ignores a name that is not plain text", () => {
    expect(parseEnvironmentAdd(JSON.stringify({ type: "environment_add", name: "Hub cloud" }))).toBe(
      "Hub cloud",
    );
    expect(parseEnvironmentAdd(JSON.stringify({ type: "environment_add", name: 5 }))).toBeUndefined();
    expect(
      parseEnvironmentAdd(JSON.stringify({ type: "environment_add", name: "x".repeat(500) })),
    ).toBeUndefined();
    expect(parseEnvironmentAdd(JSON.stringify({ type: "other", name: "x" }))).toBeUndefined();
  });
});
