import type { AgentDefinition } from "@parks-and-recs/core";
import { afterEach, describe, expect, it } from "vitest";
import { AgentLibrary } from "../agent-library/agent-library.ts";
import { SqliteVersionBook } from "../agent-library/sqlite-version-book.ts";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { SqliteEventLog } from "../event-log/sqlite-event-log.ts";
import { OfficeProjection } from "../projection/office-projection.ts";
import { recordActivity } from "../record-activity.ts";
import { manualClock, testRoster } from "../test-support/events.ts";
import { buildOfficeApp, type OfficeApp } from "./office-app.ts";

const PORT = 4318;
const TOKEN = "test-token-that-is-long-enough-0123456789";
const HEADERS = { host: `127.0.0.1:${PORT}`, authorization: `Bearer ${TOKEN}` };
const shipped: AgentDefinition = {
  slug: "builder",
  name: "builder",
  short: "Builds.",
  description: "Builds things.",
  rules: "## Role\nYou build.",
  parts: {},
  model: undefined,
  tools: [],
  version: 1,
};
const body = (over: Record<string, unknown> = {}) => ({
  short: "Builds.",
  description: "Builds things.",
  rules: "## Role\nYou build.",
  projects: [],
  shared: true,
  ...over,
});

const apps: OfficeApp[] = [];
afterEach(async () => {
  for (const app of apps.splice(0)) await app.close();
});

function setup() {
  const log = SqliteEventLog.open(":memory:");
  const bus = new InProcessEventBus<OfficeMessage>();
  const messages: OfficeMessage[] = [];
  bus.subscribe((m) => messages.push(m));
  const clock = manualClock();
  const library = new AgentLibrary({
    book: SqliteVersionBook.open(":memory:"),
    shipped: () => [shipped],
    publish: (event) => {
      bus.publish(event);
    },
    clock: () => 1,
  });
  const app = buildOfficeApp({
    port: PORT,
    token: TOKEN,
    eventLog: log,
    record: recordActivity({ log, bus, clock }),
    projection: new OfficeProjection({ log, bus, clock, roster: testRoster }),
    bus,
    writeLog: () => undefined,
    team: [],
    agentLibrary: library,
  });
  apps.push(app);
  return { app, library, messages };
}
const send = (
  app: OfficeApp,
  method: "GET" | "PUT" | "POST",
  url: string,
  payload?: unknown,
  headers: Record<string, string> = HEADERS,
) => app.inject({ method, url, headers, ...(payload === undefined ? {} : { payload: payload as object }) });

describe("the agent library routes (owner only)", () => {
  it("need the office key, for reading and for every change", async () => {
    const { app, library } = setup();
    const noKey = { host: HEADERS.host };
    for (const [method, url] of [
      ["GET", "/agents"],
      ["PUT", "/agents/builder"],
      ["POST", "/agents"],
      ["POST", "/agents/builder/restore"],
      ["POST", "/agents/builder/default"],
      ["POST", "/agents/builder/accept"],
      ["GET", "/agents/builder/proposal"],
      ["POST", "/agents/builder/decline"],
      ["GET", "/agent-helpers"],
    ] as const)
      expect((await send(app, method, url, body(), noKey)).statusCode, url).toBe(401);
    expect(library.effective("builder")?.definition.version).toBe(1);
  });

  it("lists agents with their version, source and sharing", async () => {
    const { app } = setup();
    const response = await send(app, "GET", "/agents");
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      agents: [{ slug: "builder", version: 1, source: "Default", shared: true }],
    });
  });

  it("saves an edit as the next version and tells the windows", async () => {
    const { app, messages } = setup();
    const response = await send(app, "PUT", "/agents/builder", body({ rules: "## Role\nBetter." }));
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ version: 2, changed: true });
    expect(messages).toContainEqual({ kind: "agent_library_changed" });
  });

  it("refuses a bad edit with fixed words that never echo the text", async () => {
    const { app } = setup();
    const response = await send(app, "PUT", "/agents/builder", body({ short: "z".repeat(91) }));
    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      errors: [{ field: "short", reason: "Too long. 90 characters at most." }],
    });
  });

  it("creates a new agent, shared, and restores an old version as a new one", async () => {
    const { app } = setup();
    const made = await send(app, "POST", "/agents", { slug: "ios-builder", name: "iOS builder", ...body() });
    expect(made.statusCode).toBe(201);
    await send(app, "PUT", "/agents/builder", body({ rules: "## Role\nTwo" }));
    await send(app, "PUT", "/agents/builder", body({ rules: "## Role\nThree" }));
    const restored = await send(app, "POST", "/agents/builder/restore", { version: 2 });
    expect(restored.json()).toEqual({ version: 4, changed: true });
    expect((await send(app, "POST", "/agents/builder/default")).json()).toEqual({
      version: 5,
      changed: true,
    });
  });

  it("has no route for a note or an introduction to change an agent", async () => {
    const { app, library } = setup();
    const response = await send(app, "POST", "/hires/builder", { action: "hire", rules: "## Role\nHijack" });
    expect(response.statusCode).not.toBe(200);
    expect(library.effective("builder")?.definition.rules).toBe("## Role\nYou build.");
  });

  it("shows one agent with its history, and answers a missing or badly spelled one plainly", async () => {
    const { app } = setup();
    await send(app, "PUT", "/agents/builder", body({ rules: "## Role\nTwo" }));
    const one = await send(app, "GET", "/agents/builder");
    expect(one.statusCode).toBe(200);
    expect(one.json()).toMatchObject({ definition: { version: 2 }, history: [{ version: 2 }] });
    expect((await send(app, "GET", "/agents/nobody")).statusCode).toBe(404);
    expect((await send(app, "GET", "/agents/Bad%20Slug")).statusCode).toBe(404);
  });

  it("refuses badly formed bodies and addresses with fixed words", async () => {
    const { app } = setup();
    for (const [method, url, payload] of [
      ["PUT", "/agents/builder", { nope: 1 }],
      ["PUT", "/agents/Bad%20Slug", body()],
      ["POST", "/agents", { nope: 1 }],
      ["POST", "/agents/builder/restore", { version: "x" }],
      ["POST", "/agents/Bad%20Slug/restore", { version: 1 }],
      ["POST", "/agents/Bad%20Slug/default", {}],
      ["POST", "/agents/Bad%20Slug/accept", {}],
    ] as const) {
      const response = await send(app, method, url, payload);
      expect(response.statusCode, url).toBe(400);
      expect(response.json()).toHaveProperty("errors");
    }
    expect((await send(app, "POST", "/agents/builder/accept", {})).statusCode).toBe(400);
  });
});

describe("suggestions and helper files (routes)", () => {
  it("shows a waiting suggestion as before and after, and Not now clears it", async () => {
    const { app, library } = setup();
    expect((await send(app, "GET", "/agents/builder/proposal")).statusCode).toBe(404);
    library.suggest("builder", { rules: "## Role\nYou build and re-read." });
    const shown = await send(app, "GET", "/agents/builder/proposal");
    expect(shown.json()).toMatchObject({
      nextVersion: 2,
      before: "## Role\nYou build.",
      after: "## Role\nYou build and re-read.",
    });
    expect((await send(app, "POST", "/agents/builder/decline", {})).statusCode).toBe(200);
    expect((await send(app, "GET", "/agents/builder/proposal")).statusCode).toBe(404);
    expect(library.effective("builder")?.definition.version).toBe(1);
  });

  it("serves the rendered helper files, to the office key only", async () => {
    const { app } = setup();
    const response = await send(app, "GET", "/agent-helpers");
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ files: [{ name: "builder.md" }], skipped: 0 });
    expect(response.json<{ files: { text: string }[] }>().files[0]?.text).toContain("## Role\nYou build.");
  });
});
