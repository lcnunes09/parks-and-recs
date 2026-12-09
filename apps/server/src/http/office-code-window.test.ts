import { seatTeam, teamFrom } from "@parks-and-recs/core";
import { afterEach, describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { SqliteEventLog } from "../event-log/sqlite-event-log.ts";
import { OfficeCodeCard } from "../join/office-code-card.ts";
import { OfficeProjection } from "../projection/office-projection.ts";
import { recordActivity } from "../record-activity.ts";
import { manualClock, testRoster } from "../test-support/events.ts";
import { freePort } from "../test-support/net.ts";
import { parseCodeMake, parseJoinAnswer, parseJoinApproval } from "./live-window.ts";
import { buildOfficeApp, type OfficeApp } from "./office-app.ts";

const TOKEN = "test-token-that-is-long-enough-0123456789";
const CODE = "office1-sample-code-for-a-test";
const ID = "a".repeat(32);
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
  const calls: string[] = [];
  const officeCode = {
    view: () => ({
      state: "ready" as const,
      approval: true,
      waiting: [{ id: ID, name: "Work-PC", at: 5 }],
      joined: [],
    }),
    reveal: () => CODE,
    answer: (id: string, answer: "approve" | "refuse") => {
      calls.push(`${answer} ${id}`);
      return Promise.resolve("ok" as const);
    },
    setApproval: (on: boolean) => calls.push(`approval ${String(on)}`),
    make: (what: string) => {
      calls.push(`make ${what}`);
      return Promise.resolve({ ok: true as const });
    },
  } as unknown as OfficeCodeCard;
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
    officeCode,
  });
  apps.push(app);
  await app.listen({ host: "127.0.0.1", port });
  return { port, calls, bus };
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

describe("the messages a window may send about the office code", () => {
  it("reads an answer to a request to join, only for a 32-character id", () => {
    expect(parseJoinAnswer(JSON.stringify({ type: "join_answer", id: ID, answer: "approve" }))).toEqual({
      id: ID,
      answer: "approve",
    });
    expect(parseJoinAnswer(JSON.stringify({ type: "join_answer", id: ID, answer: "maybe" }))).toBeUndefined();
    expect(
      parseJoinAnswer(JSON.stringify({ type: "join_answer", id: "x", answer: "refuse" })),
    ).toBeUndefined();
  });

  it("reads the approval switch only as a plain true or false", () => {
    expect(parseJoinApproval(JSON.stringify({ type: "join_approval", on: false }))).toBe(false);
    expect(parseJoinApproval(JSON.stringify({ type: "join_approval", on: "no" }))).toBeUndefined();
  });

  it("reads make a new code and change the keys, and nothing else", () => {
    expect(parseCodeMake(JSON.stringify({ type: "code_make", what: "new" }))).toBe("new");
    expect(parseCodeMake(JSON.stringify({ type: "code_make", what: "change-keys" }))).toBe("change-keys");
    expect(parseCodeMake(JSON.stringify({ type: "code_make", what: "rm -rf" }))).toBeUndefined();
  });
});

describe("the office code in a window", () => {
  it("sends the card with the first picture, without the code", async () => {
    const { port } = await setup();
    const { received } = await openWindow(port);

    await eventually(() => {
      expect(received[0]).toMatchObject({ type: "snapshot", officeCode: { state: "ready", approval: true } });
    });
    expect(JSON.stringify(received)).not.toContain(CODE);
  });

  it("gives the code to the window that asked to see it, and to nobody else", async () => {
    const { port } = await setup();
    const asking = await openWindow(port);
    const other = await openWindow(port);
    await eventually(() => {
      expect(asking.received).toHaveLength(1);
    });

    asking.socket.send(JSON.stringify({ type: "code_reveal" }));

    await eventually(() => {
      expect(asking.received.some((m) => m.type === "code" && m.code === CODE)).toBe(true);
    });
    expect(JSON.stringify(other.received)).not.toContain(CODE);
  });

  it("passes the owner's answer, switch and new code on", async () => {
    const { port, calls } = await setup();
    const { socket, received } = await openWindow(port);
    await eventually(() => {
      expect(received).toHaveLength(1);
    });

    socket.send(JSON.stringify({ type: "join_answer", id: ID, answer: "approve" }));
    socket.send(JSON.stringify({ type: "join_approval", on: false }));
    socket.send(JSON.stringify({ type: "code_make", what: "new" }));

    await eventually(() => {
      expect(calls).toEqual([`approve ${ID}`, "approval false", "make new"]);
    });
    await eventually(() => {
      expect(received.some((m) => m.type === "code_result" && m.ok === true)).toBe(true);
    });
  });

  it("tells every window when the list changes", async () => {
    const { port, bus } = await setup();
    const { received } = await openWindow(port);
    await eventually(() => {
      expect(received).toHaveLength(1);
    });

    bus.publish({ kind: "joins_changed" });

    await eventually(() => {
      expect(received.some((m) => m.type === "office_code")).toBe(true);
    });
  });

  it("a window that never sent the key gets no code and nothing else", async () => {
    const { port } = await setup();
    const socket = new WebSocket(`ws://127.0.0.1:${String(port)}/live`);
    const received: string[] = [];
    socket.addEventListener("message", (event) => {
      received.push(String(event.data));
    });
    await new Promise<void>((resolve) => {
      socket.addEventListener(
        "open",
        () => {
          resolve();
        },
        { once: true },
      );
    });
    socket.send(JSON.stringify({ type: "code_reveal" }));
    await new Promise((resolve) => setTimeout(resolve, 120));

    expect(received).toEqual([]);
  });
});
