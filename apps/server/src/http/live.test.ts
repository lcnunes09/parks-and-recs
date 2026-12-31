import { randomBytes } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AgentLibrary } from "../agent-library/agent-library.ts";
import { SqliteVersionBook } from "../agent-library/sqlite-version-book.ts";
import { freePort } from "../test-support/net.ts";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { SqliteEventLog } from "../event-log/sqlite-event-log.ts";
import { OfficeProjection } from "../projection/office-projection.ts";
import { recordActivity } from "../record-activity.ts";
import { seatTeam, teamFrom, type PlanView, type WorkView } from "@parks-and-recs/core";
import { makeEvent, manualClock, testRoster } from "../test-support/events.ts";
import { buildOfficeApp, type OfficeApp, type OfficeAppDeps } from "./office-app.ts";

const TOKEN = "test-token-that-is-long-enough-0123456789";

const apps: OfficeApp[] = [];
/** The optional parts of the office, named, so each test says only what it turns on. */
type Extras = Partial<
  Pick<
    OfficeAppDeps,
    | "device"
    | "cloudCrew"
    | "relayRefused"
    | "work"
    | "plan"
    | "agentLibrary"
    | "agentVersions"
    | "libraryAddress"
    | "desks"
    | "hires"
  >
>;

async function setup(extras: Extras = {}) {
  const port = await freePort();
  const log = SqliteEventLog.open(":memory:");
  const bus = new InProcessEventBus<OfficeMessage>();
  const clock = manualClock();
  const projection = new OfficeProjection({ log, bus, clock, roster: testRoster });
  projection.start();
  const team = seatTeam(
    teamFrom(testRoster.agents(), () => undefined),
    new Map(),
  ).team;
  const app = buildOfficeApp({
    port,
    token: TOKEN,
    eventLog: log,
    record: recordActivity({ log, bus, clock }),
    projection,
    bus,
    writeLog: () => undefined,
    team,
    liveAuthTimeoutMs: 50,
    version: "v0.7.0",
    ...extras,
  });
  apps.push(app);
  await app.listen({ host: "127.0.0.1", port });
  return { app, port, bus, team };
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

/** testRoster names no definitions, so each agent runs on your computer with Claude Code's defaults. */
const harness = { runsOn: "computer", tools: "all", signOff: [] };

describe("GET /live", () => {
  it("sends the whole picture, with the release, the team in roster order and each agent's desk and harness, as soon as a window proves it has the key", async () => {
    const { port } = await setup();
    const { socket, received } = await openWindow(port);

    socket.send(TOKEN);

    await eventually(() => {
      expect(received).toEqual([
        {
          type: "snapshot",
          version: "v0.7.0",
          agents: [
            { agentId: "builder", state: "idle" },
            { agentId: "reviewer", state: "idle" },
          ],
          projects: [],
          team: [
            {
              agentId: "builder",
              title: "Builder",
              kind: "claude-code-subagent",
              desk: [],
              seat: 4,
              harness,
            },
            {
              agentId: "reviewer",
              title: "Reviewer",
              kind: "claude-code-subagent",
              desk: [],
              seat: 5,
              harness,
            },
          ],
          // No fun key in this office, so the Tokens tab says the budget is off.
          budget: { on: false },
          // No relay in this office's settings, so the Cloud crew group says it is not set up.
          cloudCrew: { on: false },
          // Nothing has been seen on a branch yet, so no features (work-pipeline).
          features: [],
          threads: { lone: [], waiting: [] },
        },
      ]);
    });
  });

  it("sends the projects heard of in the snapshot and again when a new one appears (tidy-office-panels)", async () => {
    const { app, port } = await setup();
    await post(app, port, makeEvent("tool_started", { project: "parks-and-recs" }));
    const { socket, received } = await openWindow(port);

    socket.send(TOKEN);

    await eventually(() => {
      expect(received[0]).toMatchObject({ type: "snapshot", projects: [{ name: "parks-and-recs" }] });
    });
    await post(
      app,
      port,
      makeEvent("tool_started", { agentId: "reviewer", sessionId: "s2", project: "website" }),
    );
    await eventually(() => {
      const sent = received.filter((m) => (m as { type: string }).type === "projects");
      const names = (sent.at(-1) as { projects: { name: string }[] } | undefined)?.projects.map(
        (p) => p.name,
      );
      expect(names?.toSorted()).toEqual(["parks-and-recs", "website"]);
    });
  });

  it("tells the window this computer's name when it shares with your other computers (one-office)", async () => {
    const { port } = await setup({ device: "Home-PC" });
    const { socket, received } = await openWindow(port);
    socket.send(TOKEN);

    await eventually(() => {
      expect(received[0]).toMatchObject({ type: "snapshot", device: "Home-PC" });
    });
  });

  it("sends work tokens in the snapshot and again when they change (show-work-tokens)", async () => {
    let today = 1_000;
    const work = (): WorkView => ({
      agents: {
        builder: {
          today,
          week: today,
          models: [{ model: "claude-sonnet-5-5", today }],
          parts: { input: today, cacheWrite: 0, cacheRead: 0, output: 0 },
        },
      },
      threads: [],
      days: [],
    });
    const { port, bus } = await setup({ work });
    const { socket, received } = await openWindow(port);
    socket.send(TOKEN);
    await eventually(() => {
      expect(received[0]).toMatchObject({
        type: "snapshot",
        work: { agents: { builder: { today: 1_000 } } },
      });
    });

    today = 2_500;
    bus.publish({ kind: "work_changed" });
    await eventually(() => {
      expect(received.at(-1)).toMatchObject({
        type: "work",
        work: { agents: { builder: { today: 2_500 } } },
      });
    });
  });

  describe("the agent library on Details (shared-agent-library)", () => {
    const card = {
      slug: "builder",
      name: "Builder",
      short: "Builds.",
      version: 2,
      mark: "Edited by you",
      shared: true,
      recommended: 1,
      newerDefault: false,
      suggestions: 0,
    };
    const library = (cards = [card]) => ({
      cards: () => cards,
      detail: (slug: string) =>
        slug === "builder"
          ? { ...card, description: "d", rules: "## Role", tools: [], projects: [] }
          : undefined,
    });
    const agentLibrary = (lib: ReturnType<typeof library>) => lib as unknown as AgentLibrary;

    it("sends the cards in the snapshot and again when the library changes, never the rules", async () => {
      const lib = library();
      const { port, bus } = await setup({ agentLibrary: agentLibrary(lib) });
      const { socket, received } = await openWindow(port);
      socket.send(TOKEN);
      await eventually(() => {
        expect(received[0]).toMatchObject({ type: "snapshot", library: [card] });
      });
      expect(JSON.stringify(received[0])).not.toContain("## Role");
      bus.publish({ kind: "agent_library_changed" });
      await eventually(() => {
        expect(received).toContainEqual({ type: "library", library: [card] });
      });
    });

    it("refuses a library request sent before the key: the window is closed and nothing is answered", async () => {
      const { port } = await setup({ agentLibrary: agentLibrary(library()) });
      const { socket, received, closed } = await openWindow(port);
      socket.send(JSON.stringify({ type: "library_open", slug: "builder" }));
      expect((await closed).code).toBe(1008);
      expect(received).toEqual([]);
    });

    it("sends cards with exactly the card fields and no words of the agent", async () => {
      const { port } = await setup({ agentLibrary: agentLibrary(library()) });
      const { socket, received } = await openWindow(port);
      socket.send(TOKEN);
      await eventually(() => {
        expect(received[0]).toMatchObject({ type: "snapshot" });
      });
      const cards = (received[0] as { library: Record<string, unknown>[] }).library;
      expect(Object.keys(cards[0] ?? {}).sort()).toEqual(Object.keys(card).sort());
      for (const field of ["rules", "description", "model", "tools", "projects"])
        expect(cards[0]).not.toHaveProperty(field);
    });

    it("answers an opened agent to the asking window only, and says so when there is none", async () => {
      const { port } = await setup({ agentLibrary: agentLibrary(library()) });
      const asking = await openWindow(port);
      const other = await openWindow(port);
      asking.socket.send(TOKEN);
      other.socket.send(TOKEN);
      await eventually(() => {
        expect(other.received[0]).toMatchObject({ type: "snapshot" });
      });
      asking.socket.send(JSON.stringify({ type: "library_open", slug: "builder" }));
      asking.socket.send(JSON.stringify({ type: "library_open", slug: "nobody" }));
      asking.socket.send(JSON.stringify({ type: "library_open", slug: "../etc" }));
      await eventually(() => {
        expect(asking.received).toContainEqual(
          expect.objectContaining({ type: "library_agent", slug: "builder" }),
        );
        expect(asking.received).toContainEqual({ type: "library_agent", slug: "nobody", agent: null });
      });
      expect(other.received.some((m) => (m as { type?: string }).type === "library_agent")).toBe(false);
      expect(asking.received.filter((m) => (m as { type?: string }).type === "library_agent")).toHaveLength(
        2,
      );
    });
  });

  describe("saving agents from Details (shared-agent-library)", () => {
    const draft = {
      short: "Builds iOS apps.",
      description: "Builds iOS apps test first.",
      rules: "## Role\nYou build.",
      projects: [] as string[],
      shared: true,
    };
    function realLibrary() {
      const book = SqliteVersionBook.open(join(mkdtempSync(join(tmpdir(), "live-library-")), "office.db"));
      return new AgentLibrary({ book, shipped: () => [], publish: () => undefined, clock: () => 1_000 });
    }
    async function openedWindow(library: AgentLibrary) {
      const { port } = await setup({ agentLibrary: library });
      const window = await openWindow(port);
      window.socket.send(TOKEN);
      await eventually(() => {
        expect(window.received[0]).toMatchObject({ type: "snapshot" });
      });
      return window;
    }
    const results = (received: unknown[]) =>
      received.filter((m) => (m as { type?: string }).type === "library_result");

    it("creates an agent from its name and tells the asking window its address word and version", async () => {
      const library = realLibrary();
      const { socket, received } = await openedWindow(library);
      socket.send(JSON.stringify({ type: "library_create", draft: { ...draft, name: "iOS builder" } }));
      await eventually(() => {
        expect(results(received)).toEqual([
          {
            type: "library_result",
            action: "create",
            slug: "ios-builder",
            ok: true,
            version: 1,
            changed: true,
          },
        ]);
      });
      expect(library.effective("ios-builder")?.definition.name).toBe("iOS builder");
    });

    it("saves an edit as the next version, and says nothing changed when the words are the same", async () => {
      const library = realLibrary();
      library.create("ios-builder", { ...draft, name: "iOS builder" });
      const { socket, received } = await openedWindow(library);
      socket.send(
        JSON.stringify({
          type: "library_save",
          slug: "ios-builder",
          draft: { ...draft, rules: "## Role\nNew." },
        }),
      );
      socket.send(
        JSON.stringify({
          type: "library_save",
          slug: "ios-builder",
          draft: { ...draft, rules: "## Role\nNew." },
        }),
      );
      await eventually(() => {
        expect(results(received)).toEqual([
          {
            type: "library_result",
            action: "save",
            slug: "ios-builder",
            ok: true,
            version: 2,
            changed: true,
          },
          {
            type: "library_result",
            action: "save",
            slug: "ios-builder",
            ok: true,
            version: 2,
            changed: false,
          },
        ]);
      });
    });

    it("refuses with fixed words that never repeat what was sent", async () => {
      const library = realLibrary();
      library.create("ios-builder", { ...draft, name: "iOS builder" });
      const { socket, received } = await openedWindow(library);
      const long = "SECRET-WORDS ".repeat(30);
      socket.send(
        JSON.stringify({ type: "library_save", slug: "ios-builder", draft: { ...draft, description: long } }),
      );
      await eventually(() => {
        expect(results(received)).toHaveLength(1);
      });
      const refused = results(received)[0] as { ok: boolean; errors: { field: string; reason: string }[] };
      expect(refused.ok).toBe(false);
      expect(refused.errors[0]?.field).toBe("description");
      expect(JSON.stringify(refused)).not.toContain("SECRET-WORDS");
      expect(library.effective("ios-builder")?.definition.version).toBe(1);
    });

    it("sends the kept versions to the asking window, and restores one as the next version", async () => {
      const library = realLibrary();
      library.create("ios-builder", { ...draft, name: "iOS builder" });
      library.save("ios-builder", { ...draft, rules: "## Role\nNew." });
      const { socket, received } = await openedWindow(library);
      socket.send(JSON.stringify({ type: "library_history", slug: "ios-builder" }));
      await eventually(() => {
        const sent = received.find((m) => (m as { type?: string }).type === "library_history") as {
          slug: string;
          versions: { version: number; label: string; rules: string }[];
        };
        expect(sent.slug).toBe("ios-builder");
        expect(sent.versions.map((v) => [v.version, v.label])).toEqual([
          [2, "Edited by you"],
          [1, "Edited by you"],
        ]);
        expect(sent.versions[1]?.rules).toBe("## Role\nYou build.");
      });
      socket.send(JSON.stringify({ type: "library_restore", slug: "ios-builder", version: 1 }));
      socket.send(JSON.stringify({ type: "library_restore", slug: "ios-builder", version: 99 }));
      await eventually(() => {
        expect(results(received)).toMatchObject([
          { action: "restore", slug: "ios-builder", ok: true, version: 3, changed: true },
          { action: "restore", slug: "ios-builder", ok: false },
        ]);
      });
      expect(library.effective("ios-builder")?.definition.rules).toBe("## Role\nYou build.");
    });

    it("tells the asking window the library address, and a new one after Replace", async () => {
      const library = realLibrary();
      let current = "a".repeat(32);
      const address = {
        read: () =>
          Promise.resolve({ state: "ready" as const, address: `https://relay.example/l/${current}` }),
        replace: () => {
          current = "b".repeat(32);
          return Promise.resolve({ state: "ready" as const, address: `https://relay.example/l/${current}` });
        },
      };
      const { port } = await setup({ agentLibrary: library, libraryAddress: address });
      const { socket, received } = await openWindow(port);
      socket.send(TOKEN);
      await eventually(() => {
        expect(received[0]).toMatchObject({ type: "snapshot" });
      });
      const answers = () => received.filter((m) => (m as { type?: string }).type === "library_address");
      socket.send(JSON.stringify({ type: "library_address" }));
      await eventually(() => {
        expect(answers()).toEqual([
          { type: "library_address", state: "ready", address: `https://relay.example/l/${"a".repeat(32)}` },
        ]);
      });
      socket.send(JSON.stringify({ type: "library_address_replace" }));
      await eventually(() => {
        expect(answers()).toHaveLength(2);
      });
      expect(answers()[1]).toMatchObject({ address: `https://relay.example/l/${"b".repeat(32)}` });
    });

    it("says the address needs sharing when the office cannot make one", async () => {
      const library = realLibrary();
      const address = {
        read: () => Promise.resolve({ state: "needs-sharing" as const }),
        replace: () => Promise.resolve({ state: "needs-sharing" as const }),
      };
      const { port } = await setup({ agentLibrary: library, libraryAddress: address });
      const { socket, received } = await openWindow(port);
      socket.send(TOKEN);
      await eventually(() => {
        expect(received[0]).toMatchObject({ type: "snapshot" });
      });
      socket.send(JSON.stringify({ type: "library_address" }));
      await eventually(() => {
        expect(received).toContainEqual({ type: "library_address", state: "needs-sharing" });
      });
    });

    it("takes a save with rules as long as the editor allows (8 KB), not only a short one", async () => {
      const library = realLibrary();
      library.create("ios-builder", { ...draft, name: "iOS builder" });
      const { socket, received } = await openedWindow(library);
      const rules = `## Role\n${"You build well. ".repeat(500)}`.slice(0, 8 * 1024);
      socket.send(JSON.stringify({ type: "library_save", slug: "ios-builder", draft: { ...draft, rules } }));
      await eventually(() => {
        expect(results(received)).toEqual([
          {
            type: "library_result",
            action: "save",
            slug: "ios-builder",
            ok: true,
            version: 2,
            changed: true,
          },
        ]);
      });
    });

    it("never renames or creates an agent from a save that carries a name", async () => {
      const library = realLibrary();
      library.create("ios-builder", { ...draft, name: "iOS builder" });
      const { socket, received } = await openedWindow(library);
      socket.send(
        JSON.stringify({
          type: "library_save",
          slug: "ios-builder",
          draft: { ...draft, name: "Renamed", rules: "## Role\nNew." },
        }),
      );
      socket.send(
        JSON.stringify({ type: "library_save", slug: "index", draft: { ...draft, name: "Index" } }),
      );
      await eventually(() => {
        expect(results(received)).toHaveLength(2);
      });
      // The name is dropped, so the words are saved under the old name; an unknown address makes nothing.
      expect(library.effective("ios-builder")?.definition).toMatchObject({ name: "iOS builder", version: 2 });
      expect(library.effective("index")).toBeUndefined();
      expect(results(received)[1]).toMatchObject({ ok: false });
    });

    it("refuses each kind of bad text in fixed words that never repeat it", async () => {
      const library = realLibrary();
      library.create("ios-builder", { ...draft, name: "iOS builder" });
      const { socket, received } = await openedWindow(library);
      const attempts: { name: string; edit: Record<string, unknown>; field: string }[] = [
        {
          name: "secret",
          edit: { rules: "## Role\nkey sk-ant-api03-abcdefghijklmnopqrstuvwx" },
          field: "rules",
        },
        { name: "markup", edit: { description: "<script>alert(1)</script>" }, field: "description" },
        { name: "invisible", edit: { short: "Builds\u202eapps" }, field: "short" },
        { name: "model", edit: { model: "claude-opus-5-6" }, field: "model" },
        { name: "empty", edit: { short: "" }, field: "short" },
      ];
      for (const attempt of attempts)
        socket.send(
          JSON.stringify({ type: "library_save", slug: "ios-builder", draft: { ...draft, ...attempt.edit } }),
        );
      await eventually(() => {
        expect(results(received)).toHaveLength(attempts.length);
      });
      for (const [index, attempt] of attempts.entries()) {
        const answer = results(received).at(index) as { ok: boolean; errors: { field: string }[] };
        expect([attempt.name, answer.ok, answer.errors[0]?.field]).toEqual([
          attempt.name,
          false,
          attempt.field,
        ]);
        expect(JSON.stringify(answer)).not.toMatch(/sk-ant|<script|opus|202e/);
      }
      expect(library.effective("ios-builder")?.definition.version).toBe(1);
    });

    it("refuses the 41st agent and an address that is reserved or taken", async () => {
      const library = realLibrary();
      const { socket, received } = await openedWindow(library);
      for (let n = 0; n < 40; n += 1) library.createNamed({ ...draft, name: `Helper ${String(n)}` });
      socket.send(JSON.stringify({ type: "library_create", draft: { ...draft, name: "One more" } }));
      await eventually(() => {
        expect(results(received)).toHaveLength(1);
      });
      expect(results(received)[0]).toMatchObject({ ok: false, errors: [{ field: "agents" }] });
      expect(library.list()).toHaveLength(40);
      expect(library.create("index", { ...draft, name: "Index" })).toMatchObject({ ok: false });
    });

    it("refreshes a pop-up open in another window after a save", async () => {
      let publish: (event: { kind: "agent_library_changed" }) => void = () => undefined;
      const book = SqliteVersionBook.open(join(mkdtempSync(join(tmpdir(), "live-library-")), "office.db"));
      const library = new AgentLibrary({
        book,
        shipped: () => [],
        publish: (event) => {
          publish(event);
        },
        clock: () => 1_000,
      });
      library.create("ios-builder", { ...draft, name: "iOS builder" });
      const { port, bus } = await setup({ agentLibrary: library });
      publish = (event) => {
        bus.publish(event);
      };
      const watcher = await openWindow(port);
      const saver = await openWindow(port);
      for (const w of [watcher, saver]) w.socket.send(TOKEN);
      await eventually(() => {
        expect(saver.received[0]).toMatchObject({ type: "snapshot" });
        expect(watcher.received[0]).toMatchObject({ type: "snapshot" });
      });
      watcher.socket.send(JSON.stringify({ type: "library_open", slug: "ios-builder" }));
      saver.socket.send(
        JSON.stringify({
          type: "library_save",
          slug: "ios-builder",
          draft: { ...draft, rules: "## Role\nNew." },
        }),
      );
      await eventually(() => {
        const agents = watcher.received.filter((m) => (m as { type?: string }).type === "library_agent");
        expect((agents.at(-1) as { agent?: { version: number } }).agent?.version).toBe(2);
      });
      expect(saver.received.some((m) => (m as { type?: string }).type === "library_agent")).toBe(false);
    });

    it("ignores a request that is not exactly an agent draft", async () => {
      const library = realLibrary();
      const { socket, received } = await openedWindow(library);
      socket.send(JSON.stringify({ type: "library_create", draft: { ...draft, name: 5 } }));
      socket.send(JSON.stringify({ type: "library_create", draft: { ...draft, shared: "yes", name: "x" } }));
      socket.send(JSON.stringify({ type: "library_save", slug: "../x", draft }));
      socket.send(JSON.stringify({ type: "library_save", slug: "ios-builder" }));
      socket.send(JSON.stringify({ type: "library_restore", slug: "ios-builder", version: 1.5 }));
      socket.send(JSON.stringify({ type: "library_restore", slug: "ios-builder", version: "1" }));
      await new Promise((resolve) => setTimeout(resolve, 60));
      expect(results(received)).toEqual([]);
      expect(library.list()).toEqual([]);
    });
  });

  it("closes a window whose first message is longer than a key could be", async () => {
    const { port } = await setup({});
    const { socket, closed } = await openWindow(port);
    socket.send(TOKEN + "x".repeat(2000));
    expect((await closed).code).toBe(1008);
  });

  it("sends the agent library's current versions in the snapshot and again when the library changes (shared-agent-library)", async () => {
    let versions: Record<string, number> = { "ios builder": 3 };
    const { port, bus } = await setup({ agentVersions: () => versions });
    const { socket, received } = await openWindow(port);
    socket.send(TOKEN);
    await eventually(() => {
      expect(received[0]).toMatchObject({ type: "snapshot", agentVersions: { "ios builder": 3 } });
    });
    versions = { "ios builder": 5 };
    bus.publish({ kind: "agent_library_changed" });
    await eventually(() => {
      expect(received).toContainEqual({ type: "agent_versions", agentVersions: { "ios builder": 5 } });
    });
  });

  it("sends the plan meter in the snapshot and again when a reading arrives (show-work-tokens)", async () => {
    let percent = 10;
    const plan = {
      view: (): PlanView => ({
        line: true,
        reading: {
          fiveHour: { usedPercent: percent, resetsAt: 1_800_000_000 },
          at: "2026-12-07T15:10:00.000Z",
        },
      }),
      save: () => undefined,
    };
    const { port, bus } = await setup({ plan });
    const { socket, received } = await openWindow(port);
    socket.send(TOKEN);
    await eventually(() => {
      expect(received[0]).toMatchObject({
        type: "snapshot",
        plan: { line: true, reading: { fiveHour: { usedPercent: 10 } } },
      });
    });

    percent = 42;
    bus.publish({ kind: "plan_changed" });
    await eventually(() => {
      expect(received.at(-1)).toMatchObject({
        type: "plan",
        plan: { reading: { fiveHour: { usedPercent: 42 } } },
      });
    });
  });

  it("tells every window the whole team again when it changes, with no restart (new-agents-join-office)", async () => {
    const { port, bus, team } = await setup();
    const { socket, received } = await openWindow(port);
    socket.send(TOKEN);
    await eventually(() => {
      expect(received[0]).toMatchObject({ type: "snapshot" });
    });

    team.push({ ...(team[0] as (typeof team)[number]), agentId: "wren", seat: 20 });
    bus.publish({ kind: "team_changed" });

    await eventually(() => {
      const last = received.at(-1) as { type: string; team: { agentId: string }[] };
      expect(last.type).toBe("team");
      expect(last.team.map((m) => m.agentId)).toContain("wren");
    });
  });

  it("tells a new window everyone's desk and the built places, and every window when they change (bigger-office)", async () => {
    const desks = { view: () => ({ desks: { builder: "home:4" }, built: [] as string[] }) };
    const { port, bus } = await setup({ desks });
    const { socket, received } = await openWindow(port);
    socket.send(TOKEN);
    await eventually(() => {
      expect(received[0]).toMatchObject({
        type: "snapshot",
        desks: { desks: { builder: "home:4" }, built: [] },
      });
    });

    bus.publish({
      kind: "desks_changed",
      desks: { builder: "home:4", nova: "hires:0:0" },
      built: ["hires:0"],
    });

    await eventually(() => {
      expect(received.at(-1)).toEqual({
        type: "desks",
        desks: { builder: "home:4", nova: "hires:0:0" },
        built: ["hires:0"],
      });
    });
  });

  it("sends initial hires snapshot, broadcasts hires_changed, and handles owner hire_action messages", async () => {
    const view = { waiting: [], hired: [], strangers: ["mystery"], stillReporting: [] };
    const result = { value: "ok" as "ok" | "not-found" | "name-taken" | "limit-reached" };
    const calls: string[] = [];
    const hires = {
      view: () => view,
      introduce: () => "taken" as const,
      hire: (id: string) => (calls.push(`hire ${id}`), result.value),
      decline: (id: string) => (calls.push(`decline ${id}`), result.value),
      letGo: (id: string) => (calls.push(`let-go ${id}`), result.value),
      rename: (id: string, name: string) => (calls.push(`rename ${id} ${name}`), result.value),
      changeLook: (id: string) => (calls.push(`look ${id}`), result.value),
      setFunBudget: (id: string) => (calls.push(`fun ${id}`), result.value),
      hireStranger: (id: string) => (calls.push(`hire-stranger ${id}`), result.value),
      ignoreStranger: (id: string) => void calls.push(`ignore ${id}`),
    };
    const { port, bus } = await setup({ hires });
    const w1 = await openWindow(port);
    const w2 = await openWindow(port);
    w1.socket.send(TOKEN);
    w2.socket.send(TOKEN);

    await eventually(() => {
      expect(w1.received[0]).toMatchObject({ type: "snapshot", hires: view });
      expect(w2.received[0]).toMatchObject({ type: "snapshot", hires: view });
    });

    w1.socket.send(
      JSON.stringify({ type: "hire_action", agentId: "playtester", action: { action: "hire" } }),
    );
    await eventually(() => {
      expect(w1.received.find((m) => (m as { type: string }).type === "hire_action_result")).toEqual({
        type: "hire_action_result",
        agentId: "playtester",
        outcome: "ok",
      });
    });

    result.value = "name-taken";
    w1.socket.send(
      JSON.stringify({
        type: "hire_action",
        agentId: "playtester",
        action: { action: "rename", name: "Sam" },
      }),
    );
    await eventually(() => {
      expect(w1.received).toContainEqual({
        type: "hire_action_result",
        agentId: "playtester",
        outcome: "name-taken",
      });
    });

    result.value = "limit-reached";
    w1.socket.send(JSON.stringify({ type: "hire_action", agentId: "extra", action: { action: "hire" } }));
    await eventually(() => {
      expect(w1.received).toContainEqual({
        type: "hire_action_result",
        agentId: "extra",
        outcome: "limit-reached",
      });
    });

    bus.publish({ kind: "hires_changed" });
    await eventually(() => {
      expect(w1.received.find((m) => (m as { type: string }).type === "hires")).toEqual({
        type: "hires",
        hires: view,
      });
      expect(w2.received.find((m) => (m as { type: string }).type === "hires")).toEqual({
        type: "hires",
        hires: view,
      });
    });

    expect(calls).toEqual(["hire playtester", "rename playtester Sam", "hire extra"]);
  });

  it("tells the window the Cloud crew relay is set up, and nothing more about it", async () => {
    const { port } = await setup({ cloudCrew: true });
    const { socket, received } = await openWindow(port);
    socket.send(TOKEN);

    await eventually(() => {
      expect(received[0]).toMatchObject({ type: "snapshot", cloudCrew: { on: true } });
    });
    expect(JSON.stringify(received[0])).not.toMatch(/https|workers\.dev|KEY/);
  });

  it("A window opened later: the snapshot already says the relay refuses the read key", async () => {
    const { port } = await setup({ cloudCrew: true, relayRefused: () => true });
    const { socket, received } = await openWindow(port);
    socket.send(TOKEN);

    await eventually(() => {
      expect(received[0]).toMatchObject({ type: "snapshot", cloudCrew: { on: true, refused: true } });
    });
  });

  it("leaves refused out of the snapshot while the relay lets the office in", async () => {
    const { port } = await setup({ cloudCrew: true, relayRefused: () => false });
    const { socket, received } = await openWindow(port);
    socket.send(TOKEN);

    await eventually(() => {
      expect(received[0]).toMatchObject({ type: "snapshot" });
    });
    expect((received[0] as { cloudCrew: object }).cloudCrew).toEqual({ on: true });
  });

  it("tells open windows when the relay starts and stops refusing, with yes or no only", async () => {
    let refused = false;
    const { port, bus } = await setup({ cloudCrew: true, relayRefused: () => refused });
    const { socket, received } = await openWindow(port);
    socket.send(TOKEN);
    await eventually(() => {
      expect(received).toHaveLength(1);
    });

    refused = true;
    bus.publish({ kind: "cloud_crew_changed" });
    await eventually(() => {
      expect(received[1]).toEqual({ type: "cloud_crew", cloudCrew: { on: true, refused: true } });
    });

    refused = false;
    bus.publish({ kind: "cloud_crew_changed" });
    await eventually(() => {
      expect(received[2]).toEqual({ type: "cloud_crew", cloudCrew: { on: true } });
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
      // A new project is announced too (tidy-office-panels), so look the agent's message up by what it is.
      expect(received.find((m) => (m as { type: string }).type === "agent")).toMatchObject({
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

  it("closes a window that does not send the key in time, with a code that is not 'wrong key'", async () => {
    // A slow page (a busy computer, a frozen first frame) can send its key late. That must not look like a wrong
    // key, or the page would forget a good key and show the help page until a new link is opened.
    const { port } = await setup();
    const { received, closed } = await openWindow(port);

    expect((await closed).code).toBe(4008);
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

describe("stopping the office", () => {
  /** A live window that connects but never answers the office's goodbye, like a busy browser tab. */
  async function silentWindow(port: number) {
    const { connect } = await import("node:net");
    const socket = connect(port, "127.0.0.1");
    await new Promise((resolve) => socket.once("connect", resolve));
    socket.write(
      "GET /live HTTP/1.1\r\nHost: 127.0.0.1\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n" +
        // A fresh random handshake value, as a browser makes one.
        `Sec-WebSocket-Key: ${randomBytes(16).toString("base64")}\r\nSec-WebSocket-Version: 13\r\n\r\n`,
    );
    await new Promise((resolve) => socket.once("data", resolve));
    const closed = new Promise<void>((resolve) => {
      socket.once("close", () => {
        resolve();
      });
    });
    return { closed };
  }

  it("A busy window: stops within about a second, even when a window never answers goodbye", async () => {
    const { app, port } = await setup();
    const window = await silentWindow(port);

    const started = Date.now();
    await app.close();
    await window.closed;

    expect(Date.now() - started).toBeLessThan(2_000);
  }, 10_000);
});
