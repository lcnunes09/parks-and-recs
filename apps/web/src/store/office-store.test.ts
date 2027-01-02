import { describe, expect, it, vi } from "vitest";
import { CEO_LOOK, NO_FREE_TIME } from "../office-model/index.ts";
import { ALERTS_ON, type ChatLine } from "@parks-and-recs/core";
import { createOfficeStore, rowsOf } from "./office-store.ts";

const team = [
  { agentId: "builder", title: "Builder", kind: "claude-code-subagent", desk: [], seat: 4 },
  { agentId: "reviewer", title: "Reviewer", kind: "claude-code-subagent", desk: [], seat: 5 },
];

describe("office store", () => {
  it("starts connecting with nobody in it", () => {
    const state = createOfficeStore().getState();

    expect(state.status).toBe("connecting");
    expect(rowsOf(state)).toEqual([]);
  });

  it("takes the whole picture, then each change, and keeps roster order", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [{ agentId: "builder", state: "idle" }] });
    store.getState().apply({ type: "agent", agent: { agentId: "reviewer", state: "blocked", project: "p" } });

    expect(rowsOf(store.getState()).map((r) => [r.agentId, r.title, r.state])).toEqual([
      ["builder", "Builder", "idle"],
      ["reviewer", "Reviewer", "blocked"],
    ]);
  });

  it("adds an extra teammate at the next free new-hires desk, and removes them when they leave", () => {
    const store = createOfficeStore();
    const nova = {
      name: "Nova",
      look: { shirt: "#3f7cc4" },
      desk: ["mug"],
    };
    store.getState().apply({
      type: "snapshot",
      team: [...team, { agentId: "codex", title: "Codex", kind: "codex-session", desk: [], seat: 8 }],
      agents: [{ agentId: "extra:nova", state: "thinking", project: "p", extra: nova }],
    });

    const rows = rowsOf(store.getState());
    expect(rows.map((r) => r.agentId)).toEqual(["builder", "reviewer", "codex", "extra:nova"]);
    expect(rows[3]?.member).toMatchObject({ name: "Nova", seat: 9, look: { shirt: "#3f7cc4" } });

    store.getState().apply({ type: "agent", agent: { agentId: "extra:nova", state: "idle" } });
    expect(rowsOf(store.getState()).map((r) => r.agentId)).toEqual(["builder", "reviewer", "codex"]);
  });

  it("gives an extra hired for a role the roster's model for that role, until its own session says", () => {
    const store = createOfficeStore();
    const model = { id: "claude-sonnet-5-5", source: "team-default" as const };
    store.getState().apply({
      type: "snapshot",
      team: [
        {
          ...team[0],
          agentId: "builder",
          title: "Builder",
          kind: "claude-code-subagent",
          desk: [],
          seat: 4,
          model,
        },
        ...team.slice(1),
      ],
      agents: [
        {
          agentId: "extra:nova",
          state: "thinking",
          extra: { name: "Nova", look: {}, desk: [], skill: "builder" },
        },
      ],
    });
    const nova = rowsOf(store.getState()).find((r) => r.agentId === "extra:nova");
    expect(nova?.member.model).toEqual(model);
  });

  it("gives an extra Codex teammate the Codex kind, so it gets the Codex chip and no model rule", () => {
    const store = createOfficeStore();
    store.getState().apply({
      type: "snapshot",
      team,
      agents: [
        {
          agentId: "extra:juno",
          state: "thinking",
          extra: { name: "Juno", look: {}, desk: [], kind: "codex-session" },
        },
      ],
    });
    const [, , extra] = rowsOf(store.getState());
    expect(extra?.member).toMatchObject({ name: "Juno", title: "Codex", kind: "codex-session" });
  });

  it("titles an extra Antigravity teammate by its session outside tool instead of Codex", () => {
    const store = createOfficeStore();
    store.getState().apply({
      type: "snapshot",
      team,
      agents: [
        {
          agentId: "extra:milo",
          state: "thinking",
          outsideTool: "Antigravity",
          extra: { name: "Milo", look: {}, desk: [], skill: "builder" },
        },
      ],
    });
    const [, , extra] = rowsOf(store.getState());
    expect(extra?.title).toBe("Antigravity");
    expect(extra?.outsideTool).toBe("Antigravity");
  });

  it("keeps the office's alert switches, all on until the office says otherwise", () => {
    const store = createOfficeStore();
    expect(store.getState().alerts).toEqual(ALERTS_ON);
    const off = { ...ALERTS_ON, tabCount: false };
    store.getState().apply({ type: "snapshot", team, agents: [], alerts: off });
    expect(store.getState().alerts).toEqual(off);
    store.getState().apply({ type: "alerts", alerts: { ...off, lantern: false } });
    expect(store.getState().alerts.lantern).toBe(false);
  });

  it("keeps the feature board from the picture and replaces it on each change (work-pipeline)", () => {
    const store = createOfficeStore();
    expect(store.getState().features).toEqual([]);
    const one = { project: "p", name: "x", steps: [], working: [], lastSeenAt: 0 };
    store.getState().apply({ type: "snapshot", team, agents: [], features: [one] });
    expect(store.getState().features).toEqual([one]);
    store.getState().apply({ type: "features", features: [] });
    expect(store.getState().features).toEqual([]);
  });

  it("keeps what the office can read of pull requests, not connected until it says", () => {
    const store = createOfficeStore();
    expect(store.getState().pullRequests).toEqual({ status: "not_connected", records: [] });
    const reading = {
      status: "connected" as const,
      records: [{ repo: "o/r", number: 3, branch: "b", state: "merged" as const }],
    };
    store.getState().apply({ type: "snapshot", team, agents: [], pullRequests: reading });
    expect(store.getState().pullRequests).toEqual(reading);
    store
      .getState()
      .apply({ type: "pull_requests", pullRequests: { status: "old", records: reading.records } });
    expect(store.getState().pullRequests.status).toBe("old");
    store.getState().apply({ type: "snapshot", team, agents: [] });
    expect(store.getState().pullRequests).toEqual({ status: "not_connected", records: [] });
  });

  it("keeps the threads in line from the picture and replaces them on each change (seat-threads-by-role)", () => {
    const store = createOfficeStore();
    expect(store.getState().threads).toEqual({ lone: [], waiting: [] });
    const waiting = [{ sessionId: "b", project: "p", skill: "builder", since: 5 }];
    store.getState().apply({ type: "snapshot", team, agents: [], threads: { lone: [], waiting } });
    expect(store.getState().threads.waiting).toEqual(waiting);
    store.getState().apply({ type: "threads", threads: { lone: [], waiting: [] } });
    expect(store.getState().threads.waiting).toEqual([]);
  });

  it("keeps the open questions from the picture and replaces them on each change", () => {
    const store = createOfficeStore();
    expect(store.getState().questions).toEqual([]);
    const q = { id: "q1", agentId: "builder", sessionId: "s1", tool: "Bash", preview: "npm test" };

    store.getState().apply({ type: "snapshot", team, agents: [], questions: [q] });
    expect(store.getState().questions).toEqual([q]);

    store.getState().apply({ type: "questions", questions: [] });
    expect(store.getState().questions).toEqual([]);

    store.getState().apply({ type: "snapshot", team, agents: [] });
    expect(store.getState().questions).toEqual([]);
  });

  it("keeps the projects the office has heard of, none until it says, and follows its news", () => {
    const store = createOfficeStore();
    expect(store.getState().projects).toBeUndefined();

    const heard = [{ name: "parks-and-recs", lastNoteAt: 1_700_000_000_000 }];
    store.getState().apply({ type: "snapshot", team, agents: [], projects: heard });
    expect(store.getState().projects).toEqual(heard);
    store.getState().apply({ type: "projects", projects: [] });
    expect(store.getState().projects).toEqual([]);
    store.getState().apply({ type: "snapshot", team, agents: [] });
    expect(store.getState().projects).toBeUndefined();
  });

  it("knows whether the Cloud crew is set up, off until the office says", () => {
    const store = createOfficeStore();
    expect(store.getState().cloudCrew).toEqual({ on: false });

    store.getState().apply({ type: "snapshot", team, agents: [], cloudCrew: { on: true } });
    expect(store.getState().cloudCrew).toEqual({ on: true });
    store.getState().apply({ type: "snapshot", team, agents: [] });
    expect(store.getState().cloudCrew).toEqual({ on: false });
  });

  it("Fixed: follows the office's news that the relay refuses the read key, and that it lets it in again", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [], cloudCrew: { on: true, refused: true } });
    expect(store.getState().cloudCrew).toEqual({ on: true, refused: true });

    store.getState().apply({ type: "cloud_crew", cloudCrew: { on: true } });
    expect(store.getState().cloudCrew).toEqual({ on: true });
  });

  it("keeps the Connections rows from the picture and from each change (connect-every-project)", () => {
    const store = createOfficeStore();
    expect(store.getState().connections).toBeUndefined();
    const connections = {
      rows: [{ kind: "computer-app" as const, label: "Windows app", state: "not-connected" as const }],
      rulesBehind: [],
      notConnectedCount: 1,
      everythingConnected: false,
      footnote: "x",
    };
    store.getState().apply({ type: "snapshot", team: [], agents: [], connections });
    expect(store.getState().connections).toEqual(connections);
    store.getState().apply({ type: "connections", connections: { ...connections, notConnectedCount: 0 } });
    expect(store.getState().connections?.notConnectedCount).toBe(0);
    store.getState().apply({ type: "snapshot", team: [], agents: [] });
    expect(store.getState().connections).toBeUndefined();
  });

  it("keeps the plan meter from the picture and each reading (show-work-tokens)", () => {
    const store = createOfficeStore();
    expect(store.getState().plan).toEqual({ line: false });
    store.getState().apply({ type: "snapshot", team: [], agents: [], plan: { line: true } });
    expect(store.getState().plan).toEqual({ line: true });
    const reading = {
      fiveHour: { usedPercent: 42, resetsAt: 1_800_000_000 },
      at: "2026-12-07T15:10:00.000Z",
    };
    store.getState().apply({ type: "plan", plan: { line: true, reading } });
    expect(store.getState().plan.reading).toEqual(reading);
    store.getState().apply({ type: "snapshot", team: [], agents: [] });
    expect(store.getState().plan).toEqual({ line: false });
  });

  it("keeps work tokens from the picture and each change, and puts each agent's on its row (show-work-tokens)", () => {
    const store = createOfficeStore();
    expect(store.getState().work).toEqual({ agents: {}, threads: [], days: [] });
    const leo = {
      today: 1_200,
      week: 3_000,
      models: [{ model: "claude-sonnet-5-5", today: 1_200 }],
      parts: { input: 1_200, cacheWrite: 0, cacheRead: 0, output: 0 },
    };
    store.getState().apply({
      type: "snapshot",
      team,
      agents: [],
      work: { agents: { builder: leo }, threads: [], days: [] },
    });
    expect(store.getState().work.agents.builder).toEqual(leo);
    store.getState().apply({ type: "work", work: { agents: {}, threads: [], days: [] } });
    expect(store.getState().work.agents).toEqual({});

    const [row, quiet] = rowsOf({
      team,
      agents: new Map(),
      work: { agents: { builder: leo }, threads: [], days: [] },
    });
    expect(row?.work).toEqual(leo);
    expect(quiet).not.toHaveProperty("work");
  });

  it("keeps the budget, off until the office says", () => {
    const store = createOfficeStore();
    expect(store.getState().budget).toEqual({ on: false });

    store.getState().apply({ type: "snapshot", team, agents: [], budget: { on: true, star: "builder" } });
    expect(store.getState().budget).toEqual({ on: true, star: "builder" });
    store.getState().apply({ type: "budget", budget: { on: true } });
    expect(store.getState().budget).toEqual({ on: true });
  });

  it("keeps Local fun as the office says it, and none before an office that knows it", () => {
    const store = createOfficeStore();
    expect(store.getState().localFun).toBeUndefined();
    const view = {
      on: true,
      mode: "backup" as const,
      choices: false,
      countRequests: false,
      chip: "ready" as const,
      today: 1,
      cap: 300,
      model: "m",
    };
    store.getState().apply({ type: "snapshot", team, agents: [], localFun: view });
    expect(store.getState().localFun).toEqual(view);
    store.getState().apply({ type: "local_fun", localFun: { ...view, chip: "writing" } });
    expect(store.getState().localFun?.chip).toBe("writing");
    expect(store.getState().localFunFailed).toBe(false);
    store.getState().apply({ type: "local_fun_failed" });
    expect(store.getState().localFunFailed).toBe(true);
    store.getState().apply({ type: "local_fun", localFun: view }); // the next good picture clears it
    expect(store.getState().localFunFailed).toBe(false);
  });

  it("keeps the Free-time log as the office says it, and an empty one before an office that knows it", () => {
    const store = createOfficeStore();
    expect(store.getState().freeTime).toEqual(NO_FREE_TIME);
    const row = {
      agent: "sam",
      label: "Stretching",
      treatment: "as_written" as const,
      place: "on the floor",
      at: 5,
    };
    store.getState().apply({
      type: "snapshot",
      team,
      agents: [],
      freeTime: { ...NO_FREE_TIME, log: [row], notShownToday: 1 },
    });
    expect(store.getState().freeTime.log).toEqual([row]);
    store.getState().apply({ type: "free_time", freeTime: { ...NO_FREE_TIME, notShownToday: 4 } });
    expect(store.getState().freeTime).toEqual({ ...NO_FREE_TIME, notShownToday: 4 });
    store.getState().apply({ type: "snapshot", team, agents: [] }); // an older office knows nothing of it
    expect(store.getState().freeTime).toEqual(NO_FREE_TIME);
  });

  it("marks the star, each wallet and the latest thought on the rows while the fun budget is on", () => {
    const budget = {
      on: true,
      agents: [{ agentId: "builder", fun: 1_200, bonus: 0 }],
      star: "builder",
      thoughts: [{ agentId: "builder", text: "A good day." }],
    };
    const agents = new Map();
    const [leo, priya] = rowsOf({ team, agents, budget });
    expect(leo).toMatchObject({ star: true, wallet: "1.2k / 10k", thought: "A good day." });
    expect(priya).toMatchObject({ wallet: "0 / 10k" });
    expect(priya).not.toHaveProperty("star");
    expect(rowsOf({ team, agents }).at(0)).not.toHaveProperty("wallet");
  });

  it("remembers which release the office is, and knows none before it connects", () => {
    const store = createOfficeStore();
    expect(store.getState().version).toBeUndefined();

    store.getState().apply({ type: "snapshot", version: "v0.7.0", team, agents: [] });

    expect(store.getState().version).toBe("v0.7.0");
  });

  it("Runs on Home-PC: names this computer's own sessions once the office shares, and leaves the cloud alone", () => {
    const store = createOfficeStore();
    store.getState().apply({
      type: "snapshot",
      device: "Home-PC",
      team,
      agents: [
        {
          agentId: "builder",
          state: "blocked",
          places: [{ state: "blocked" }, { device: "Laptop", state: "calling_tool" }],
        },
        { agentId: "reviewer", state: "thinking", runsIn: "cloud" },
      ],
    });

    const [builder, reviewer] = rowsOf(store.getState());
    expect(builder?.device).toBe("Home-PC");
    expect(builder?.places).toEqual([
      { device: "Home-PC", state: "blocked" },
      { device: "Laptop", state: "calling_tool" },
    ]);
    expect(reviewer?.device).toBeUndefined();
  });

  it("Cloud and laptop: names this computer's place and leaves the cloud place in the cloud", () => {
    const store = createOfficeStore();
    store.getState().apply({
      type: "snapshot",
      device: "Home-PC",
      team,
      agents: [
        {
          agentId: "builder",
          state: "blocked",
          runsIn: "cloud",
          places: [{ cloud: true, cloudEnv: "Default", state: "blocked" }, { state: "calling_tool" }],
        },
      ],
    });

    expect(rowsOf(store.getState())[0]?.places).toEqual([
      { cloud: true, cloudEnv: "Default", state: "blocked" },
      { device: "Home-PC", state: "calling_tool" },
    ]);
  });

  it("names no computer when the office does not share", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [{ agentId: "builder", state: "thinking" }] });

    expect(rowsOf(store.getState())[0]?.device).toBeUndefined();
  });

  it("shows an agent with no news yet as free", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [] });

    expect(rowsOf(store.getState())[1]).toMatchObject({
      agentId: "reviewer",
      state: "idle",
      member: { seat: 5 },
    });
  });

  it("A thread on your phone: shows only the team, however many cloud notes arrive", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [] });
    store.getState().apply({
      type: "agent",
      agent: { agentId: "builder", state: "thinking", runsIn: "cloud", sessionName: "Fix login" },
    });

    const rows = rowsOf(store.getState());
    expect(rows.map((r) => r.agentId)).toEqual(["builder", "reviewer"]);
    expect(rows[0]).toMatchObject({
      state: "thinking",
      runsIn: "cloud",
      member: { seat: rows[0]?.member.seat },
    });
  });

  it("follows the connection status", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "status", status: "offline" });

    expect(store.getState().status).toBe("offline");
  });

  it("opens and closes an agent's card", () => {
    const store = createOfficeStore();
    store.getState().select("builder");
    expect(store.getState().selected).toBe("builder");

    store.getState().select(undefined);
    expect(store.getState().selected).toBeUndefined();
  });

  it("remembers whether the system asks for less motion", () => {
    const store = createOfficeStore();
    expect(store.getState().reducedMotion).toBe(false);

    store.getState().setReducedMotion(true);

    expect(store.getState().reducedMotion).toBe(true);
  });

  it("starts with your default look, or the one it is given", () => {
    expect(createOfficeStore().getState().ceoLook).toEqual(CEO_LOOK);
    const redBun = { ...CEO_LOOK, style: "bun", hair: "#b4472d" } as const;
    expect(createOfficeStore({ ceoLook: redBun }).getState().ceoLook).toEqual(redBun);
  });

  it("changes your look and saves it", () => {
    const saveCeoLook = vi.fn();
    const store = createOfficeStore({ saveCeoLook });
    const bun = { ...CEO_LOOK, style: "bun" } as const;

    store.getState().setCeoLook(bun);

    expect(store.getState().ceoLook).toEqual(bun);
    expect(saveCeoLook).toHaveBeenCalledWith(bun);
  });

  it("Got it: remembers the replies you have seen, starting from the ones it is given, and saves them", () => {
    const saveSeen = vi.fn();
    const store = createOfficeStore({ seen: new Set(["a@1"]), saveSeen });

    store.getState().markSeen("b@2");

    expect([...store.getState().seen]).toEqual(["a@1", "b@2"]);
    expect(saveSeen).toHaveBeenCalledWith(new Set(["a@1", "b@2"]));
  });

  it("shows one card at a time: your card or an agent's", () => {
    const store = createOfficeStore();
    store.getState().select("builder");
    store.getState().openYou(true);
    expect(store.getState().selected).toBeUndefined();
    expect(store.getState().youOpen).toBe(true);

    store.getState().select("builder");
    expect(store.getState().youOpen).toBe(false);
  });
});

describe("office chat in the store (the office keeps it)", () => {
  const line = (at: number, text: string): ChatLine => ({ at, from: "qa", text, kind: "social" });

  it("A reload keeps the chat: shows today's lines the office sends with the picture", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [], chat: [line(1, "Hi"), line(2, "Coffee?")] });

    expect(store.getState().chat.map((said) => said.text)).toEqual(["Hi", "Coffee?"]);
  });

  it("adds each new line the office says, and makes none of its own from a change", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [] });
    store
      .getState()
      .apply({ type: "agent", agent: { agentId: "qa", state: "thinking", helperOf: "builder" } });
    expect(store.getState().chat).toEqual([]);

    const handOff: ChatLine = { at: 5, from: "builder", to: "qa", text: "Over to you, Priya", kind: "work" };
    store.getState().apply({ type: "chat", line: handOff });
    expect(store.getState().chat).toEqual([handOff]);
  });

  it("Back online: the office's picture replaces what this window had, so no line shows twice", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [], chat: [line(1, "Hi")] });
    store.getState().apply({ type: "chat", line: line(2, "Coffee?") });
    store.getState().apply({ type: "snapshot", team, agents: [], chat: [line(1, "Hi"), line(2, "Coffee?")] });

    expect(store.getState().chat).toHaveLength(2);
  });

  it("keeps the newest 100 lines (A long day)", () => {
    const store = createOfficeStore();
    for (let i = 0; i < 105; i++) store.getState().apply({ type: "chat", line: line(i, `line ${i}`) });

    const chat = store.getState().chat;
    expect(chat).toHaveLength(100);
    expect(chat[0]?.text).toBe("line 5");
    expect(chat.at(-1)?.text).toBe("line 104");
  });
});

describe("model rules", () => {
  it("start empty, come with the snapshot and change with the office's news", () => {
    const store = createOfficeStore();
    expect(store.getState().modelRules).toEqual({ approvals: [], alerts: [], sessions: {} });
    const rules = {
      approvals: [
        { scope: "agent" as const, key: "builder", model: "claude-opus-5-5", approvedOn: "2026-12-08" },
      ],
      alerts: [],
      sessions: {},
    };

    store.getState().apply({ type: "snapshot", team: [], agents: [], modelRules: rules });
    expect(store.getState().modelRules).toEqual(rules);

    store.getState().apply({ type: "model_rules", modelRules: { approvals: [], alerts: [], sessions: {} } });
    expect(store.getState().modelRules.approvals).toEqual([]);

    store.getState().apply({ type: "snapshot", team: [], agents: [] });
    expect(store.getState().modelRules).toEqual({ approvals: [], alerts: [], sessions: {} });
  });
});

describe("project names you gave (tidy-office-panels)", () => {
  const team = [{ agentId: "inbox-manager", title: "Inbox Manager", seat: 0 }];
  const agent = { agentId: "inbox-manager", state: "thinking" as const, project: "unknown" };

  it("shows work with no name as Other work and keeps the office's own name for renaming", () => {
    const [row] = rowsOf({ team: team as never, agents: new Map([["inbox-manager", agent]]) });

    expect(row).toMatchObject({ project: "Other work", projectKey: "unknown" });
  });

  it("shows the name you gave on every row", () => {
    const [row] = rowsOf({
      team: team as never,
      agents: new Map([["inbox-manager", agent]]),
      projectNames: { unknown: "Taxes" },
    });

    expect(row).toMatchObject({ project: "Taxes", projectKey: "unknown" });
  });

  it("keeps the office's names from the snapshot and from news, and the office's refusal", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", agents: [], team: [], projectNames: { unknown: "Taxes" } });
    expect(store.getState().projectNames).toEqual({ unknown: "Taxes" });

    store.getState().apply({ type: "rename_refused", project: "unknown", reason: "taken" });
    expect(store.getState().renameRefused).toEqual({ project: "unknown", reason: "taken" });

    store.getState().apply({ type: "project_names", names: {} });
    expect(store.getState().projectNames).toEqual({});
    expect(store.getState().renameRefused).toBeUndefined();
  });
});

describe("the release this page was loaded under (say-when-pr-checks-unread)", () => {
  const snap = (version?: string) =>
    ({ type: "snapshot", ...(version !== undefined ? { version } : {}), team: [], agents: [] }) as const;

  it("remembers the first release it saw and keeps it when the office reports a newer one", () => {
    const store = createOfficeStore();
    expect(store.getState().loadedVersion).toBeUndefined();
    store.getState().apply(snap("v0.19.2"));
    store.getState().apply(snap("v0.20.0"));
    expect(store.getState().loadedVersion).toBe("v0.19.2");
    expect(store.getState().version).toBe("v0.20.0");
  });

  it("waits for the first release the office names", () => {
    const store = createOfficeStore();
    store.getState().apply(snap());
    expect(store.getState().loadedVersion).toBeUndefined();
    store.getState().apply(snap("v0.19.2"));
    expect(store.getState().loadedVersion).toBe("v0.19.2");
  });

  it("knows whether the Chat box has text", () => {
    const store = createOfficeStore();
    expect(store.getState().chatHasText).toBe(false);
    store.getState().setChatHasText(true);
    expect(store.getState().chatHasText).toBe(true);
  });
});

describe("the agent library (shared-agent-library)", () => {
  const card = {
    slug: "builder",
    name: "Builder",
    short: "Builds.",
    version: 2,
    mark: "Edited by you" as const,
    shared: true,
    recommended: 0,
    hasDefault: true,
    newerDefault: false,
    suggestions: 0,
  };
  const detail = { ...card, description: "d", rules: "## Role", tools: [], projects: [] };

  it("keeps the cards from the snapshot and replaces them with news", () => {
    const store = createOfficeStore();
    expect(store.getState().library).toEqual([]);
    store.getState().apply({ type: "snapshot", agents: [], team: [], library: [card] });
    expect(store.getState().library).toEqual([card]);
    store.getState().apply({ type: "library", library: [] });
    expect(store.getState().library).toEqual([]);
  });

  it("holds the opened agent until it is closed, and never for another agent's answer", () => {
    const store = createOfficeStore();
    store.getState().openLibrary("builder");
    expect(store.getState().libraryOpen).toEqual({ slug: "builder" });
    store.getState().apply({ type: "library_agent", slug: "other", agent: detail });
    expect(store.getState().libraryOpen).toEqual({ slug: "builder" });
    store.getState().apply({ type: "library_agent", slug: "builder", agent: detail });
    expect(store.getState().libraryOpen).toEqual({ slug: "builder", agent: detail });
    store.getState().closeLibrary();
    expect(store.getState().libraryOpen).toBeUndefined();
  });

  it("says an opened agent is gone when the office has none, and ignores an answer after closing", () => {
    const store = createOfficeStore();
    store.getState().openLibrary("builder");
    store.getState().apply({ type: "library_agent", slug: "builder", agent: null });
    expect(store.getState().libraryOpen).toEqual({ slug: "builder", agent: null });
    store.getState().closeLibrary();
    store.getState().apply({ type: "library_agent", slug: "builder", agent: detail });
    expect(store.getState().libraryOpen).toBeUndefined();
  });
});

describe("the answer to a library save (shared-agent-library)", () => {
  const saved = { action: "save" as const, slug: "builder", ok: true as const, version: 2, changed: true };

  it("keeps the last answer until it is cleared, and a new Details visit starts clean", () => {
    const store = createOfficeStore();
    expect(store.getState().libraryResult).toBeUndefined();
    store.getState().apply({ type: "library_result", result: saved });
    expect(store.getState().libraryResult).toEqual(saved);
    store.getState().clearLibraryResult();
    expect(store.getState().libraryResult).toBeUndefined();
    store.getState().apply({ type: "library_result", result: saved });
    store.getState().openLibrary("builder");
    expect(store.getState().libraryResult).toBeUndefined();
  });
});

describe("the kept versions (shared-agent-library)", () => {
  const versions = [{ version: 2, label: "Edited by you", short: "s", rules: "r" }];

  it("holds the versions of the open agent only, and drops them when another is opened or it closes", () => {
    const store = createOfficeStore();
    store.getState().openLibrary("builder");
    store.getState().apply({ type: "library_history", slug: "other", versions });
    expect(store.getState().libraryHistory).toBeUndefined();
    store.getState().apply({ type: "library_history", slug: "builder", versions });
    expect(store.getState().libraryHistory).toEqual({ slug: "builder", versions });
    store.getState().openLibrary("reviewer");
    expect(store.getState().libraryHistory).toBeUndefined();
    store.getState().openLibrary("builder");
    store.getState().apply({ type: "library_history", slug: "builder", versions });
    store.getState().closeLibrary();
    expect(store.getState().libraryHistory).toBeUndefined();
  });
});

describe("library versions (shared-agent-library)", () => {
  it("starts empty, takes the snapshot's versions and replaces them with news", () => {
    const store = createOfficeStore();
    expect(store.getState().agentVersions).toEqual({});
    store.getState().apply({ type: "snapshot", agents: [], team: [], agentVersions: { builder: 2 } });
    expect(store.getState().agentVersions).toEqual({ builder: 2 });
    store.getState().apply({ type: "agent_versions", agentVersions: { builder: 3 } });
    expect(store.getState().agentVersions).toEqual({ builder: 3 });
  });
});

describe("projects shown under another (match-project-name-and-titles)", () => {
  it("keeps the choices from the picture and each change, and the last refusal until the next change", () => {
    const store = createOfficeStore();
    store
      .getState()
      .apply({ type: "snapshot", agents: [], team: [], projectAliases: { "ng-cli": "next-game" } });
    expect(store.getState().projectAliases).toEqual({ "ng-cli": "next-game" });

    store.getState().apply({ type: "show_under_refused", project: "x", reason: "unknown-project" });
    expect(store.getState().showUnderRefused).toEqual({ project: "x", reason: "unknown-project" });

    store.getState().apply({ type: "project_aliases", aliases: {} });
    expect(store.getState().projectAliases).toEqual({});
    expect(store.getState().showUnderRefused).toBeUndefined();
  });

  it("keeps hidden projects from snapshot and project_hidden updates", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", agents: [], team: [], projectHidden: ["ng-cli"] });
    expect(store.getState().projectHidden).toEqual(["ng-cli"]);

    store.getState().apply({ type: "project_hidden", hidden: [] });
    expect(store.getState().projectHidden).toEqual([]);
  });
});
