import { seatTeam, teamFrom } from "@parks-and-recs/core";
import { afterEach, describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { SqliteEventLog } from "../event-log/sqlite-event-log.ts";
import { OfficeProjection } from "../projection/office-projection.ts";
import { recordActivity } from "../record-activity.ts";
import { MINUTE, makeEvent, manualClock, testRoster } from "../test-support/events.ts";
import { freePort } from "../test-support/net.ts";
import { FeatureDesk } from "../work/feature-desk.ts";
import { SqliteFeatureBook } from "../work/sqlite-feature-book.ts";
import { parseFeatureApproval, parseFeatureName, parseRoleChoice } from "./live-window.ts";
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
    roster: testRoster,
    featureNotes: { approvals: () => desk.approvals(), names: () => desk.names() },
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
    team: seatTeam(teamFrom(testRoster.agents()), new Map()).team,
    liveAuthTimeoutMs: 50,
    features: desk,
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

const finishedSpec = { workKind: "spec" as const, feature: "x" };

describe("features in a window (work-pipeline)", () => {
  it("a window gets the board with its first picture, and a tap moves the feature on for every window", async () => {
    const { port, record, clock, projection } = await setup();
    record(makeEvent("session_finished", finishedSpec));
    clock.advance(MINUTE);
    projection.refresh();

    const laptop = await openWindow(port);
    const phone = await openWindow(port);
    await eventually(() => {
      expect(phone.received[0]).toMatchObject({ type: "snapshot" });
      expect((phone.received[0]?.features as { waiting?: string }[])[0]?.waiting).toBe("spec");
    });

    laptop.socket.send(
      JSON.stringify({ type: "feature_approve", project: "parks-and-recs", feature: "x", stage: "spec" }),
    );
    await eventually(() => {
      for (const w of [laptop, phone]) {
        const boards = w.received.filter((m) => m.type === "features");
        expect((boards.at(-1)?.features as { readyFor?: string }[])[0]?.readyFor).toBe("build");
      }
    });
  });

  it("ignores a tap for a stage that is not waiting", async () => {
    const { port, record, clock } = await setup();
    record(makeEvent("session_finished", finishedSpec));
    clock.advance(MINUTE);
    const { socket, received } = await openWindow(port);
    socket.send(
      JSON.stringify({ type: "feature_approve", project: "parks-and-recs", feature: "x", stage: "build" }),
    );
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(received.filter((m) => m.type === "features")).toEqual([]);
  });

  it("lets a window name a thread's feature", async () => {
    const { port, record } = await setup();
    record(makeEvent("prompt_received", { sessionId: "mail", project: "inbox" }));
    const { socket, received } = await openWindow(port);
    socket.send(JSON.stringify({ type: "feature_name", agentId: "builder", feature: "inbox-zero" }));
    await eventually(() => {
      const boards = received.filter((m) => m.type === "features");
      expect((boards.at(-1)?.features as { name: string }[])[0]?.name).toBe("inbox-zero");
    });
  });
});

describe("parseFeatureApproval and parseFeatureName", () => {
  const approve = (o: object) =>
    JSON.stringify({ type: "feature_approve", project: "p", feature: "f", stage: "spec", ...o });

  it("reads exactly a project, a plain feature name and an approvable stage", () => {
    expect(parseFeatureApproval(approve({}))).toEqual({ project: "p", feature: "f", stage: "spec" });
    expect(parseFeatureApproval(approve({ stage: "ship" }))).toBeUndefined();
    expect(parseFeatureApproval(approve({ stage: "nope" }))).toBeUndefined();
    expect(parseFeatureApproval(approve({ feature: "Has Spaces" }))).toBeUndefined();
    expect(parseFeatureApproval(approve({ project: "a/b" }))).toBeUndefined();
    expect(parseFeatureApproval("not json")).toBeUndefined();
  });

  it("reads a name, an empty name, and nothing else", () => {
    const name = (feature: unknown) => JSON.stringify({ type: "feature_name", agentId: "builder", feature });
    expect(parseFeatureName(name("inbox-zero"))).toEqual({ agentId: "builder", feature: "inbox-zero" });
    expect(parseFeatureName(name(""))).toEqual({ agentId: "builder", feature: undefined });
    expect(parseFeatureName(name("Not A Name"))).toBeUndefined();
    expect(parseFeatureName(name(7))).toBeUndefined();
  });
});

describe("parseRoleChoice", () => {
  const choose = (o: object) =>
    JSON.stringify({ type: "role_choose", sessionId: "thread-1", role: "reviewer", ...o });

  it("reads a thread and a role from the closed list, and nothing else", () => {
    expect(parseRoleChoice(choose({}))).toEqual({ sessionId: "thread-1", role: "reviewer" });
    expect(parseRoleChoice(choose({ role: "quick fix" }))).toEqual({
      sessionId: "thread-1",
      role: "quick fix",
    });
    expect(parseRoleChoice(choose({ role: "plumber" }))).toBeUndefined();
    expect(parseRoleChoice(choose({ role: 7 }))).toBeUndefined();
    expect(parseRoleChoice(choose({ sessionId: "a/b" }))).toBeUndefined();
    expect(parseRoleChoice("not json")).toBeUndefined();
  });
});
