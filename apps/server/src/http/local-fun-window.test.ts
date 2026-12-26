import { seatTeam, teamFrom } from "@parks-and-recs/core";
import { afterEach, describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { SqliteEventLog } from "../event-log/sqlite-event-log.ts";
import type { LocalFun, LocalFunView } from "../local-fun/local-fun.ts";
import { OfficeProjection } from "../projection/office-projection.ts";
import { recordActivity } from "../record-activity.ts";
import { manualClock, testRoster } from "../test-support/events.ts";
import { freePort } from "../test-support/net.ts";
import { parseLocalFunChange } from "./live-window.ts";
import { buildOfficeApp, type OfficeApp } from "./office-app.ts";

const TOKEN = "test-token-that-is-long-enough-0123456789";
const apps: OfficeApp[] = [];
afterEach(async () => {
  for (const app of apps.splice(0)) await app.close();
});

const VIEW: LocalFunView = {
  on: false,
  mode: "backup",
  choices: false,
  countRequests: false,
  chip: "off",
  today: 0,
  cap: 300,
  model: "qwen3:14b",
};

async function setup(options: { failing?: boolean } = {}) {
  const port = await freePort();
  const log = SqliteEventLog.open(":memory:");
  const bus = new InProcessEventBus<OfficeMessage>();
  const clock = manualClock();
  const projection = new OfficeProjection({ log, bus, clock, roster: testRoster });
  projection.start();
  const calls: string[] = [];
  let view = VIEW;
  const failing = options.failing === true;
  const localFun = {
    view: () => view,
    change: (patch: Record<string, unknown>) => {
      calls.push(`change ${JSON.stringify(patch)}`);
      if (failing) return Promise.reject(new Error("disk full"));
      view = { ...view, ...patch };
      bus.publish({ kind: "budget_changed" });
      return Promise.resolve();
    },
    check: () => {
      calls.push("check");
      return Promise.resolve({ state: "ready" as const });
    },
  } as unknown as LocalFun;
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
    localFun,
  });
  apps.push(app);
  await app.listen({ host: "127.0.0.1", port });
  return { port, calls };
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

describe("the switches a window may send about Local fun", () => {
  it("reads only the three known switches, with plain values", () => {
    const parse = (change: unknown) =>
      parseLocalFunChange(JSON.stringify({ type: "local_fun_change", change }));
    expect(parse({ on: true })).toEqual({ on: true });
    expect(parse({ mode: "replace", choices: false })).toEqual({ mode: "replace", choices: false });
    expect(parse({ mode: "everything" })).toBeUndefined();
    expect(parse({ on: "yes" })).toBeUndefined();
    expect(parse({ url: "http://example.com" })).toBeUndefined(); // the address is never set from a window
    expect(parse({})).toBeUndefined();
    expect(parseLocalFunChange("not json")).toBeUndefined();
  });
});

describe("Local fun in a window", () => {
  it("sends the card with the first picture, words and numbers only", async () => {
    const { port } = await setup();
    const { received } = await openWindow(port);
    await eventually(() => {
      expect(received[0]).toMatchObject({ type: "snapshot", localFun: { chip: "off", model: "qwen3:14b" } });
    });
  });

  it("passes the owner's switch and check on, and tells every window of the change", async () => {
    const { port, calls } = await setup();
    const one = await openWindow(port);
    const two = await openWindow(port);
    await eventually(() => {
      expect(one.received).toHaveLength(1);
      expect(two.received).toHaveLength(1);
    });

    one.socket.send(JSON.stringify({ type: "local_fun_change", change: { on: true } }));
    one.socket.send(JSON.stringify({ type: "local_fun_check" }));

    await eventually(() => {
      expect(calls).toEqual(['change {"on":true}', "check"]);
    });
    await eventually(() => {
      expect(two.received.some((m) => m.type === "local_fun" && (m.localFun as { on: boolean }).on)).toBe(
        true,
      );
    });
  });

  it("ignores a change it does not understand", async () => {
    const { port, calls } = await setup();
    const { socket, received } = await openWindow(port);
    await eventually(() => {
      expect(received).toHaveLength(1);
    });
    socket.send(JSON.stringify({ type: "local_fun_change", change: { url: "http://example.com" } }));
    socket.send(JSON.stringify({ type: "local_fun_check" }));
    await eventually(() => {
      expect(calls).toEqual(["check"]);
    });
  });

  it("says so in plain words, to that window only, when a switch could not be saved, and keeps running", async () => {
    const { port } = await setup({ failing: true });
    const asking = await openWindow(port);
    const other = await openWindow(port);
    await eventually(() => {
      expect(asking.received).toHaveLength(1);
      expect(other.received).toHaveLength(1);
    });

    asking.socket.send(JSON.stringify({ type: "local_fun_change", change: { on: true } }));

    await eventually(() => {
      expect(asking.received.some((m) => m.type === "local_fun_failed")).toBe(true);
    });
    expect(other.received.some((m) => m.type === "local_fun_failed")).toBe(false);
    // The office is still up and answers the next message.
    asking.socket.send(JSON.stringify({ type: "local_fun_check" }));
    await eventually(() => {
      expect(asking.received.length).toBeGreaterThan(1);
    });
  });
});
