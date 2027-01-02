import { seatTeam, teamFrom } from "@parks-and-recs/core";
import { afterEach, describe, expect, it } from "vitest";
import { ProjectNameSettings } from "../project-names/project-names.ts";
import { SqliteProjectNameBook } from "../project-names/sqlite-project-name-book.ts";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { SqliteEventLog } from "../event-log/sqlite-event-log.ts";
import { OfficeProjection } from "../projection/office-projection.ts";
import { recordActivity } from "../record-activity.ts";
import { manualClock, testRoster } from "../test-support/events.ts";
import { freePort } from "../test-support/net.ts";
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
  const projectNames = new ProjectNameSettings({
    book: SqliteProjectNameBook.open(":memory:"),
    bus,
    projects: () => ["parks-and-recs", "unknown"],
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
    projectNames,
  });
  apps.push(app);
  await app.listen({ host: "127.0.0.1", port });
  return { port, projectNames };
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

describe("Renaming a project from a window (spec: tidy-office-panels, Rename a project)", () => {
  it("a window gets the names with its first picture", async () => {
    const { port, projectNames } = await setup();
    projectNames.rename("unknown", "Taxes");
    const { received } = await openWindow(port);
    await eventually(() => {
      expect(received[0]).toMatchObject({ type: "snapshot", projectNames: { unknown: "Taxes" } });
    });
  });

  it("a name given in one window reaches every window", async () => {
    const { port, projectNames } = await setup();
    const laptop = await openWindow(port);
    const phone = await openWindow(port);
    await eventually(() => {
      expect(phone.received[0]).toMatchObject({ type: "snapshot" });
    });

    laptop.socket.send(JSON.stringify({ type: "rename_project", project: "unknown", name: "Taxes" }));

    await eventually(() => {
      expect(phone.received).toContainEqual({ type: "project_names", names: { unknown: "Taxes" } });
      expect(laptop.received).toContainEqual({ type: "project_names", names: { unknown: "Taxes" } });
    });
    expect(projectNames.view()).toEqual({ unknown: "Taxes" });
  });

  it("tells only the asking window when a name is taken, and keeps the old one", async () => {
    const { port, projectNames } = await setup();
    const laptop = await openWindow(port);
    const phone = await openWindow(port);
    await eventually(() => {
      expect(phone.received[0]).toMatchObject({ type: "snapshot" });
    });

    laptop.socket.send(
      JSON.stringify({ type: "rename_project", project: "unknown", name: "parks-and-recs" }),
    );

    await eventually(() => {
      expect(laptop.received).toContainEqual({ type: "rename_refused", project: "unknown", reason: "taken" });
    });
    expect(phone.received.some((m) => m.type === "rename_refused")).toBe(false);
    expect(projectNames.view()).toEqual({});
  });

  it("ignores a rename that is not two plain strings", async () => {
    const { port, projectNames } = await setup();
    const { socket } = await openWindow(port);
    socket.send(JSON.stringify({ type: "rename_project", project: "unknown", name: 5 }));
    socket.send(JSON.stringify({ type: "rename_project", project: "", name: "x" }));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(projectNames.view()).toEqual({});
  });
});

describe("Showing a project under another from a window (spec: match-project-name-and-titles)", () => {
  it("a window gets the choices with its first picture", async () => {
    const { port, projectNames } = await setup();
    projectNames.showUnder("unknown", "parks-and-recs");
    const { received } = await openWindow(port);
    await eventually(() => {
      expect(received[0]).toMatchObject({
        type: "snapshot",
        projectAliases: { unknown: "parks-and-recs" },
      });
    });
  });

  it("a choice made in one window reaches every window, and undo does too", async () => {
    const { port, projectNames } = await setup();
    const laptop = await openWindow(port);
    const phone = await openWindow(port);
    await eventually(() => {
      expect(phone.received[0]).toMatchObject({ type: "snapshot" });
    });

    laptop.socket.send(
      JSON.stringify({ type: "show_project_under", project: "unknown", target: "parks-and-recs" }),
    );
    await eventually(() => {
      expect(phone.received).toContainEqual({
        type: "project_aliases",
        aliases: { unknown: "parks-and-recs" },
      });
    });

    laptop.socket.send(JSON.stringify({ type: "show_project_under", project: "unknown", target: "" }));
    await eventually(() => {
      expect(phone.received).toContainEqual({ type: "project_aliases", aliases: {} });
    });
    expect(projectNames.aliases()).toEqual({});
  });

  it("tells only the asking window when a choice is refused, and changes nothing", async () => {
    const { port, projectNames } = await setup();
    const laptop = await openWindow(port);
    const phone = await openWindow(port);
    await eventually(() => {
      expect(phone.received[0]).toMatchObject({ type: "snapshot" });
    });

    laptop.socket.send(JSON.stringify({ type: "show_project_under", project: "unknown", target: "nobody" }));

    await eventually(() => {
      expect(laptop.received).toContainEqual({
        type: "show_under_refused",
        project: "unknown",
        reason: "unknown-project",
      });
    });
    expect(phone.received.some((m) => m.type === "show_under_refused")).toBe(false);
    expect(projectNames.aliases()).toEqual({});
  });

  it("ignores a choice that is not two plain strings", async () => {
    const { port, projectNames } = await setup();
    const { socket } = await openWindow(port);
    socket.send(JSON.stringify({ type: "show_project_under", project: "unknown", target: 5 }));
    socket.send(JSON.stringify({ type: "show_project_under", project: "", target: "x" }));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(projectNames.aliases()).toEqual({});
  });
});

describe("Hiding and restoring a project from a window (projects-page-redesign-and-hide)", () => {
  it("sends projectHidden in the initial snapshot and broadcasts project_hide changes live", async () => {
    const { port, projectNames } = await setup();
    projectNames.setHidden("unknown", true);
    const laptop = await openWindow(port);
    const phone = await openWindow(port);
    await eventually(() => {
      expect(laptop.received[0]).toMatchObject({ type: "snapshot", projectHidden: ["unknown"] });
      expect(phone.received[0]).toMatchObject({ type: "snapshot", projectHidden: ["unknown"] });
    });

    laptop.socket.send(JSON.stringify({ type: "project_hide", project: "unknown", hidden: false }));
    await eventually(() => {
      expect(phone.received).toContainEqual({ type: "project_hidden", hidden: [] });
      expect(laptop.received).toContainEqual({ type: "project_hidden", hidden: [] });
    });
    expect(projectNames.hidden()).toEqual([]);
  });

  it("ignores malformed project_hide messages", async () => {
    const { port, projectNames } = await setup();
    const { socket } = await openWindow(port);
    socket.send(JSON.stringify({ type: "project_hide", project: "", hidden: true }));
    socket.send(JSON.stringify({ type: "project_hide", project: "unknown", hidden: "yes" }));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(projectNames.hidden()).toEqual([]);
  });
});
