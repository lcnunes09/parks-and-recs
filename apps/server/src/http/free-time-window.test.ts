import { seatTeam, teamFrom, type RequestAction } from "@parks-and-recs/core";
import { afterEach, describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { SqliteEventLog } from "../event-log/sqlite-event-log.ts";
import { OfficeProjection } from "../projection/office-projection.ts";
import { recordActivity } from "../record-activity.ts";
import { manualClock, testRoster } from "../test-support/events.ts";
import { freePort } from "../test-support/net.ts";
import { buildOfficeApp, type OfficeApp } from "./office-app.ts";
import type { FreeTimeView } from "../free-time/free-time.ts";

const TOKEN = "test-token-that-is-long-enough-0123456789";
const apps: OfficeApp[] = [];
afterEach(async () => {
  for (const app of apps.splice(0)) await app.close();
});

const VIEW: FreeTimeView = {
  log: [
    {
      agent: "sam",
      label: "Counting the ceiling tiles",
      treatment: "as_written",
      place: "on the floor",
      at: 1_000,
    },
  ],
  notShownToday: 2,
  requests: [],
  wants: [],
  diary: [],
};

async function setup() {
  const port = await freePort();
  const log = SqliteEventLog.open(":memory:");
  const bus = new InProcessEventBus<OfficeMessage>();
  const clock = manualClock();
  const projection = new OfficeProjection({ log, bus, clock, roster: testRoster });
  projection.start();
  const seen = {
    acted: [] as [string, RequestAction][],
    cleared: [] as string[],
  };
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
    freeTime: {
      view: () => VIEW,
      act: (id, action) => {
        seen.acted.push([id, action]);
      },
      clearDiary: (agent) => {
        seen.cleared.push(agent);
      },
    },
  });
  apps.push(app);
  await app.listen({ host: "127.0.0.1", port });
  const socket = new WebSocket(`ws://127.0.0.1:${String(port)}/live`);
  const received: Record<string, unknown>[] = [];
  socket.addEventListener("message", (event) => {
    received.push(JSON.parse(String(event.data)) as Record<string, unknown>);
  });
  await new Promise((resolve) => {
    socket.addEventListener("open", resolve, { once: true });
  });
  socket.send(TOKEN);
  return { socket, received, seen, bus };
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

const wish = {
  type: "wish_wanted",
  agent: "sam",
  needs: { energy: 0.5, coffee: 0.5, hunger: 0.5, fun: 0.5, company: 0.5 },
  mood: "fine",
  at: { x: 0, z: 0 },
  occupants: [],
  floorTaken: [],
  free: [],
};

describe("free-time messages in a window", () => {
  it("a window cannot ask the model for a wish: the office asks for itself, and a wish message is ignored", async () => {
    const { socket, received } = await setup();
    socket.send(JSON.stringify(wish));
    socket.send(JSON.stringify({ type: "diary_clear", agent: "sam" }));
    await eventually(() => {
      expect(received.some((m) => m.type === "wish_made")).toBe(false);
    });
  });

  it("the log arrives with the first picture and again whenever something changes", async () => {
    const { received, bus } = await setup();
    await eventually(() => {
      expect(received.find((m) => m.type === "snapshot")?.freeTime).toEqual(VIEW);
    });
    bus.publish({ kind: "budget_changed" });
    await eventually(() => {
      expect(received).toContainEqual({ type: "free_time", freeTime: VIEW });
    });
  });

  it("request answers and diary clears reach the service, and nothing else does", async () => {
    const { socket, seen } = await setup();
    socket.send(JSON.stringify({ type: "request_action", id: "r1", action: "snooze" }));
    socket.send(JSON.stringify({ type: "diary_clear", agent: "sam" }));
    socket.send(JSON.stringify({ type: "request_action", id: "r1", action: "execute" }));
    socket.send(JSON.stringify({ ...wish, extra: "x" }));
    await eventually(() => {
      expect(seen.acted).toEqual([["r1", "snooze"]]);
      expect(seen.cleared).toEqual(["sam"]);
    });
  });
});
