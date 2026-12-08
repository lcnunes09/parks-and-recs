import { seatTeam, teamFrom, type Roster } from "@parks-and-recs/core";
import { afterEach, describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { SqliteEventLog } from "../event-log/sqlite-event-log.ts";
import { OfficeProjection } from "../projection/office-projection.ts";
import { recordActivity } from "../record-activity.ts";
import { makeEvent, manualClock } from "../test-support/events.ts";
import { freePort } from "../test-support/net.ts";
import { FeatureDesk } from "../work/feature-desk.ts";
import { SqliteFeatureBook } from "../work/sqlite-feature-book.ts";
import { buildOfficeApp, type OfficeApp } from "./office-app.ts";

const TOKEN = "test-token-that-is-long-enough-0123456789";
const apps: OfficeApp[] = [];
afterEach(async () => {
  for (const app of apps.splice(0)) await app.close();
});

const team: Roster = {
  agents: () => [
    { id: "generalist", scheduled: false, kind: "main-session" },
    { id: "builder", scheduled: false, kind: "claude-code-subagent" },
    { id: "reviewer", scheduled: false, kind: "claude-code-subagent" },
  ],
};

async function setup() {
  const port = await freePort();
  const log = SqliteEventLog.open(":memory:");
  const bus = new InProcessEventBus<OfficeMessage>();
  const clock = manualClock();
  const book = SqliteFeatureBook.open(":memory:");
  const desk: FeatureDesk = new FeatureDesk({
    book,
    view: () => projection.features(),
    now: () => clock.now().getTime(),
    hasThread: (sessionId) => projection.hasThread(sessionId),
    changed: () => {
      projection.refresh();
    },
  });
  const projection = new OfficeProjection({
    log,
    bus,
    clock,
    roster: team,
    featureNotes: {
      approvals: () => desk.approvals(),
      names: () => desk.names(),
      roles: () => desk.roles(),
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
    team: seatTeam(teamFrom(team.agents()), new Map()).team,
    features: desk,
    liveAuthTimeoutMs: 50,
  });
  apps.push(app);
  await app.listen({ host: "127.0.0.1", port });
  return { port, record, projection };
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
  lone: { sessionId: string; teammate: string; roleMissing?: boolean }[];
}

describe("choosing a role for a thread with none (seat-threads-by-role)", () => {
  it("seats the thread on the chosen role and tells every window", async () => {
    const { port, record } = await setup();
    record(
      makeEvent("prompt_received", {
        agentId: "generalist",
        sessionId: "t1",
        sessionName: "Find the slow start",
      }),
    );
    const laptop = await openWindow(port);
    const phone = await openWindow(port);
    await eventually(() => {
      const first = phone.received[0]?.threads as Board | undefined;
      expect(first?.lone[0]).toMatchObject({ sessionId: "t1", teammate: "generalist", roleMissing: true });
    });

    laptop.socket.send(JSON.stringify({ type: "role_choose", sessionId: "t1", role: "reviewer" }));
    await eventually(() => {
      for (const w of [laptop, phone]) {
        const boards = w.received.filter((m) => m.type === "threads");
        const row = (boards.at(-1)?.threads as Board).lone[0];
        expect(row?.teammate).toBe("reviewer");
        expect(row?.roleMissing).toBeUndefined();
      }
    });
  });

  it("ignores a thread the office does not know and a role that is not on the list", async () => {
    const { port, record } = await setup();
    record(
      makeEvent("prompt_received", {
        agentId: "generalist",
        sessionId: "t1",
        sessionName: "Find the slow start",
      }),
    );
    const { socket, received } = await openWindow(port);
    await eventually(() => {
      expect(received[0]).toMatchObject({ type: "snapshot" });
    });
    socket.send(JSON.stringify({ type: "role_choose", sessionId: "nope", role: "reviewer" }));
    socket.send(JSON.stringify({ type: "role_choose", sessionId: "t1", role: "plumber" }));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(received.filter((m) => m.type === "threads")).toEqual([]);
  });
});
