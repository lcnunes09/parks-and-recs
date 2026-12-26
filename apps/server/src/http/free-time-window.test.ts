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
import type { WishMade, WishRequest } from "../free-time/free-time.ts";

const TOKEN = "test-token-that-is-long-enough-0123456789";
const apps: OfficeApp[] = [];
afterEach(async () => {
  for (const app of apps.splice(0)) await app.close();
});

const PLAN: WishMade = {
  agent: "sam",
  plan: {
    kind: "spot",
    spot: "cafe",
    pose: "sit",
    label: "I want a coffee",
    category: "drink",
    treatment: "as_written",
    isNew: true,
  },
};

async function setup() {
  const port = await freePort();
  const log = SqliteEventLog.open(":memory:");
  const bus = new InProcessEventBus<OfficeMessage>();
  const clock = manualClock();
  const projection = new OfficeProjection({ log, bus, clock, roster: testRoster });
  projection.start();
  const seen = {
    wished: [] as WishRequest[],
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
      wanted: (request) => {
        seen.wished.push(request);
        return Promise.resolve(PLAN);
      },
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
  return { socket, received, seen };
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
  it("a wish gets its plan back, to that window", async () => {
    const { socket, received, seen } = await setup();
    socket.send(JSON.stringify(wish));
    await eventually(() => {
      expect(received).toContainEqual({ type: "wish_made", agent: "sam", plan: PLAN.plan });
    });
    expect(seen.wished[0]?.agent).toBe("sam");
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
    expect(seen.wished).toHaveLength(0);
  });
});
