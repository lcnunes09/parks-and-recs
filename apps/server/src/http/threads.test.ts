import { seatTeam, teamFrom, type Roster } from "@parks-and-recs/core";
import { afterEach, describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { SqliteEventLog } from "../event-log/sqlite-event-log.ts";
import { OfficeProjection } from "../projection/office-projection.ts";
import { recordActivity } from "../record-activity.ts";
import { MINUTE, makeEvent, manualClock } from "../test-support/events.ts";
import { freePort } from "../test-support/net.ts";
import { buildOfficeApp, type OfficeApp } from "./office-app.ts";

const TOKEN = "test-token-that-is-long-enough-0123456789";
const apps: OfficeApp[] = [];
afterEach(async () => {
  for (const app of apps.splice(0)) await app.close();
});

/** A team with one reviewer and no hire slots, so a second reviewer thread has to wait in line. */
const noExtras: Roster = {
  agents: () => [
    { id: "generalist", scheduled: false, kind: "main-session" },
    { id: "builder", scheduled: false, kind: "claude-code-subagent" },
    { id: "reviewer", scheduled: false, kind: "claude-code-subagent" },
  ],
  maxExtras: () => 0,
};

async function setup() {
  const port = await freePort();
  const log = SqliteEventLog.open(":memory:");
  const bus = new InProcessEventBus<OfficeMessage>();
  const clock = manualClock();
  const projection = new OfficeProjection({ log, bus, clock, roster: noExtras });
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
    team: seatTeam(teamFrom(noExtras.agents()), new Map()).team,
    liveAuthTimeoutMs: 50,
  });
  apps.push(app);
  await app.listen({ host: "127.0.0.1", port });
  return { port, record, clock, projection };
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

interface Board {
  waiting: { sessionId: string; skill: string }[];
  lone: { sessionId: string; roleMissing?: boolean }[];
}

describe("the thread board in a window (seat-threads-by-role)", () => {
  it("gives a window the threads waiting in line and the one with no role in its first picture", async () => {
    const { port, record, clock, projection } = await setup();
    record(
      makeEvent("prompt_received", {
        agentId: "generalist",
        sessionId: "r1",
        sessionName: "Reviewer: first",
      }),
    );
    clock.advance(MINUTE);
    record(
      makeEvent("prompt_received", {
        agentId: "generalist",
        sessionId: "r2",
        sessionName: "Reviewer: second",
        at: clock.now().getTime(),
      }),
    );
    record(
      makeEvent("prompt_received", {
        agentId: "generalist",
        sessionId: "n1",
        sessionName: "Untitled thread",
        at: clock.now().getTime(),
      }),
    );
    projection.refresh();

    const { received } = await openWindow(port);
    await eventually(() => {
      const board = received[0]?.threads as Board;
      expect(board.waiting.map((w) => [w.sessionId, w.skill])).toEqual([["r2", "reviewer"]]);
      expect(board.lone.find((l) => l.sessionId === "n1")?.roleMissing).toBe(true);
    });
  });

  it("tells every window when a thread starts waiting", async () => {
    const { port, record, clock } = await setup();
    const { received } = await openWindow(port);
    await eventually(() => {
      expect(received[0]).toMatchObject({ type: "snapshot" });
    });
    record(
      makeEvent("prompt_received", {
        agentId: "generalist",
        sessionId: "r1",
        sessionName: "Reviewer: first",
      }),
    );
    record(
      makeEvent("prompt_received", {
        agentId: "generalist",
        sessionId: "r2",
        sessionName: "Reviewer: second",
        at: clock.now().getTime(),
      }),
    );
    await eventually(() => {
      const boards = received.filter((m) => m.type === "threads");
      expect((boards.at(-1)?.threads as Board).waiting.map((w) => w.sessionId)).toEqual(["r2"]);
    });
  });
});
