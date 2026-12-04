import { createServer } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { SqliteEventLog } from "../event-log/sqlite-event-log.ts";
import { OfficeProjection } from "../projection/office-projection.ts";
import { recordActivity } from "../record-activity.ts";
import { makeEvent, manualClock, testRoster } from "../test-support/events.ts";
import { buildOfficeApp, type OfficeApp } from "./office-app.ts";

const TOKEN = "test-token-that-is-long-enough-0123456789";

/** Asks the computer for a free port, so tests never clash with a real office on 4317. */
async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      probe.close(() => {
        if (address && typeof address === "object") resolve(address.port);
        else reject(new Error("no port"));
      });
    });
  });
}

const apps: OfficeApp[] = [];
async function setup() {
  const port = await freePort();
  const log = SqliteEventLog.open(":memory:");
  const bus = new InProcessEventBus<OfficeMessage>();
  const clock = manualClock();
  const projection = new OfficeProjection({ log, bus, clock, roster: testRoster });
  projection.start();
  const app = buildOfficeApp({
    port,
    token: TOKEN,
    eventLog: log,
    record: recordActivity({ log, bus, clock }),
    projection,
    bus,
    writeLog: () => undefined,
    liveAuthTimeoutMs: 50,
  });
  apps.push(app);
  await app.listen({ host: "127.0.0.1", port });
  return { app, port };
}

afterEach(async () => {
  for (const app of apps.splice(0)) await app.close();
});

/** Opens a real live window (Node's built-in WebSocket) and records everything the office sends it. */
async function openWindow(port: number) {
  const socket = new WebSocket(`ws://127.0.0.1:${port}/live`);
  const received: unknown[] = [];
  const closed = new Promise<{ code: number }>((resolve) => {
    socket.addEventListener("close", (event) => {
      resolve({ code: event.code });
    });
  });
  socket.addEventListener("message", (event) => {
    received.push(JSON.parse(String(event.data)));
  });
  await new Promise((resolve) => {
    socket.addEventListener("open", resolve, { once: true });
  });
  return { socket, received, closed };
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

const post = (app: OfficeApp, port: number, body: object) =>
  app.inject({
    method: "POST",
    url: "/events",
    headers: { host: `127.0.0.1:${port}`, authorization: `Bearer ${TOKEN}` },
    payload: body,
  });

describe("GET /live", () => {
  it("sends the whole picture as soon as a window proves it has the key", async () => {
    const { port } = await setup();
    const { socket, received } = await openWindow(port);

    socket.send(TOKEN);

    await eventually(() => {
      expect(received).toEqual([
        {
          type: "snapshot",
          agents: [
            { agentId: "builder", state: "idle" },
            { agentId: "reviewer", state: "idle" },
          ],
        },
      ]);
    });
  });

  it("tells an open window within a second when an agent starts using a tool", async () => {
    const { app, port } = await setup();
    const { socket, received } = await openWindow(port);
    socket.send(TOKEN);
    await eventually(() => {
      expect(received).toHaveLength(1);
    });

    await post(app, port, makeEvent("tool_started", { tool: "Bash" }));

    await eventually(() => {
      expect(received[1]).toEqual({
        type: "agent",
        agent: { agentId: "builder", state: "calling_tool", project: "parks-and-recs", tool: "Bash" },
      });
    }, 1_000);
  });

  it("closes a window that sends the wrong key, and sends it nothing", async () => {
    const { port } = await setup();
    const { socket, received, closed } = await openWindow(port);

    socket.send("not-the-key");

    expect((await closed).code).toBe(1008);
    expect(received).toEqual([]);
  });

  it("closes a window that does not send the key in time", async () => {
    const { port } = await setup();
    const { received, closed } = await openWindow(port);

    expect((await closed).code).toBe(1008);
    expect(received).toEqual([]);
  });

  it("stops sending to a window after it closes", async () => {
    const { app, port } = await setup();
    const { socket, closed } = await openWindow(port);
    socket.send(TOKEN);
    socket.close();
    await closed;

    // Would throw from the bus if a closed window were still subscribed and failed to send.
    expect((await post(app, port, makeEvent("prompt_received"))).statusCode).toBe(202);
  });
});
