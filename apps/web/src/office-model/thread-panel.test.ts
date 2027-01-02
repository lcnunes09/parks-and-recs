import type { FeatureView, LoneRow, ThreadBoard } from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import type { AgentRow } from "../store/office-store.ts";
import {
  buildThreadPanel,
  isBareRoleLabel,
  isWorkingRow,
  panelCounts,
  phaseWords,
  readableName,
  standInTitle,
  titleAndFixing,
  visibleGroups,
  workingIn,
  type ThreadPanelInput,
} from "./thread-panel.ts";

const NOW = Date.UTC(2026, 11, 8, 12, 0);
const MIN = 60_000;
const THREAD = "cse_01ABCDEFGHJKMNPQRSTVWXYZ12";
const THREAD_URL = "https://claude.ai/code/session_01ABCDEFGHJKMNPQRSTVWXYZ12";

const row = (agentId: string, name: string, title: string, over: Partial<AgentRow> = {}): AgentRow =>
  ({
    agentId,
    title,
    member: { name, title },
    state: "idle",
    ...over,
  }) as AgentRow;

const team: AgentRow[] = [
  row("builder", "Leo", "Builder"),
  row("reviewer", "Priya", "Reviewer"),
  row("spec-writer", "Iris", "Spec writer"),
  row("generalist", "Sam", "Generalist"),
  row("inbox", "Otto", "Inbox Manager"),
];

/** The team with one teammate's facts changed. */
const changed = (id: string, over: Partial<AgentRow>): AgentRow[] =>
  team.map((r) => (r.agentId === id ? { ...r, ...over } : r));
const NO_THREADS: ThreadBoard = { lone: [], waiting: [] };
const feature = (over: Partial<FeatureView> = {}): FeatureView => ({
  project: "parks-and-recs",
  name: "role-seating",
  stage: "build",
  steps: [
    { stage: "spec", seen: true, teammate: "spec-writer", working: false },
    { stage: "build", seen: true, teammate: "builder", working: true },
    { stage: "review", seen: false, working: false },
    { stage: "qa", seen: false, working: false },
    { stage: "ship", seen: false, working: false },
  ],
  working: ["builder"],
  holder: "builder",
  lastSeenAt: NOW,
  ...over,
});
const withoutHolder = (f: FeatureView): FeatureView => {
  const { holder: _holder, ...rest } = f;
  return rest;
};
const lone = (over: Partial<LoneRow> = {}): LoneRow => ({
  project: "parks-and-recs",
  sessionId: "s1",
  teammate: "generalist",
  working: true,
  since: NOW - MIN,
  ...over,
});
/** Everything waiting on you across the groups, before any filter. */
const waitingIn = (groups: readonly { readonly waiting: number }[]): number =>
  groups.reduce((n, g) => n + g.waiting, 0);
const panel = (over: {
  rows?: AgentRow[];
  features?: FeatureView[];
  threads?: ThreadBoard;
  names?: Record<string, string>;
  aliases?: Record<string, string>;
  agentVersions?: Readonly<Record<string, number>>;
}) =>
  buildThreadPanel({
    ...(over.agentVersions === undefined ? {} : { agentVersions: over.agentVersions }),
    rows: over.rows ?? team,
    features: over.features ?? [],
    threads: over.threads ?? NO_THREADS,
    names: over.names ?? {},
    ...(over.aliases === undefined ? {} : { aliases: over.aliases }),
    now: NOW,
  });

describe("a row of a piece of work", () => {
  it("draws the steps its chain has, done before now and not started after", () => {
    const [group] = panel({ features: [feature()] }).groups;
    const [thread] = group?.rows ?? [];
    expect(thread?.title).toBe("Role seating");
    expect(thread?.steps.map((s) => [s.label, s.tone])).toEqual([
      ["Spec", "done"],
      ["Build", "now"],
      ["Review", "todo"],
      ["QA", "todo"],
      ["Ship", "todo"],
    ]);
  });

  it("draws only three steps for a quick fix", () => {
    const quick = feature({
      steps: [
        { stage: "build", seen: true, teammate: "builder", working: true },
        { stage: "review", seen: false, working: false },
        { stage: "ship", seen: false, working: false },
      ],
    });
    const [thread] = panel({ features: [quick] }).groups[0]?.rows ?? [];
    expect(thread?.steps.map((s) => s.label)).toEqual(["Build", "Review", "Ship"]);
  });

  it("lists who did each step that was seen, with the role and the model of its thread", () => {
    const f = feature({
      steps: [
        { stage: "spec", seen: true, teammate: "spec-writer", model: "claude-sonnet-5-5", working: false },
        { stage: "build", seen: true, teammate: "builder", working: true },
        { stage: "review", seen: false, working: false },
      ],
    });
    const [thread] = panel({ features: [f] }).groups[0]?.rows ?? [];
    expect(thread?.steps[0]?.by).toEqual({ name: "Iris", role: "Spec writer", model: "Sonnet 5.5" });
    expect(thread?.steps[1]?.by).toMatchObject({ name: "Leo", role: "Builder" });
    expect(thread?.steps[2]?.by).toBeUndefined();
  });

  it("names the teammate holding the current step, with their role", () => {
    const [thread] = panel({ features: [feature()] }).groups[0]?.rows ?? [];
    expect(thread?.holder).toMatchObject({ agentId: "builder", name: "Leo", role: "Builder" });
  });

  it("shows the project the way you named it", () => {
    const [group] = panel({ features: [feature()], names: { "parks-and-recs": "Parks" } }).groups;
    expect(group?.name).toBe("Parks");
  });
});

describe("what a row waits for", () => {
  it("says a permission request in the office's words, with the tool", () => {
    const blocked = changed("builder", { state: "blocked", tool: "Bash", runsIn: "terminal" });
    const [thread] = panel({ rows: blocked, features: [feature()] }).groups[0]?.rows ?? [];
    expect(thread).toMatchObject({
      state: "needs",
      ask: { kind: "allow", text: "Allow this action", tool: "Bash", canAnswer: true },
    });
  });

  it("never says what the thread said: a plain wait is just 'Needs you'", () => {
    const blocked = changed("builder", { state: "blocked" });
    const [thread] = panel({ rows: blocked, features: [feature()] }).groups[0]?.rows ?? [];
    expect(thread?.ask).toMatchObject({ kind: "needs-you", text: "Needs you" });
    expect(JSON.stringify(thread)).not.toMatch(/ready|merge/i);
  });

  it("offers Approve only on a finished step with no pull request", () => {
    const waiting = feature({ waiting: "spec", canApprove: true, working: [], stage: "spec" });
    const [thread] = panel({ features: [waiting] }).groups[0]?.rows ?? [];
    expect(thread).toMatchObject({
      state: "needs",
      approve: { project: "parks-and-recs", feature: "role-seating", stage: "spec" },
    });
  });

  it("offers no Approve on a step that has a pull request, which its merge approves", () => {
    const waiting = feature({
      waiting: "build",
      canApprove: false,
      working: [],
      pullRequest: "lcnunes09/parks-and-recs#246",
    });
    const [thread] = panel({ features: [waiting] }).groups[0]?.rows ?? [];
    expect(thread?.state).toBe("needs");
    expect(thread?.approve).toBeUndefined();
    expect(thread?.links.pullRequest).toMatchObject({ badge: "PR 246" });
  });

  it("shows a pull request found by branch and still offers Approve on a step whose thread reported none", () => {
    const waiting = feature({
      waiting: "build",
      canApprove: true,
      working: [],
      stage: "build",
      pullRequest: "lcnunes09/parks-and-recs#402",
      steps: [
        {
          stage: "build",
          seen: true,
          teammate: "builder",
          working: false,
          branchPullRequest: "lcnunes09/parks-and-recs#402",
        },
      ],
    });
    const [thread] = panel({ features: [waiting] }).groups[0]?.rows ?? [];
    expect(thread?.links.pullRequest).toMatchObject({ badge: "PR 402" });
    expect(thread?.approve).toMatchObject({ stage: "build" });
  });

  it("says a row between steps waits for a teammate", () => {
    const between = withoutHolder(feature({ working: [], waitingFor: "review" }));
    const [thread] = panel({ features: [between] }).groups[0]?.rows ?? [];
    expect(thread).toMatchObject({ state: "line", stateWords: "Waiting for a Reviewer" });
  });

  it("keeps finished steps done and marks the step it waits for as next", () => {
    const between = withoutHolder(
      feature({
        stage: "spec",
        working: [],
        waitingFor: "build",
        steps: [
          { stage: "spec", seen: true, teammate: "spec-writer", working: false },
          { stage: "build", seen: false, working: false },
          { stage: "review", seen: false, working: false },
          { stage: "qa", seen: false, working: false },
          { stage: "ship", seen: false, working: false },
        ],
      }),
    );
    const [thread] = panel({ features: [between] }).groups[0]?.rows ?? [];
    expect(thread?.stateWords).toBe("Waiting for a Builder");
    expect(thread?.steps.map((s) => s.tone)).toEqual(["done", "now", "todo", "todo", "todo"]);
  });
});

describe("the title of a row with no name (fix-thread-names-and-status)", () => {
  const titleOf = (over: Partial<LoneRow>) =>
    panel({ threads: { lone: [lone(over)], waiting: [] } }).groups[0]?.rows[0]?.title;

  const lineTitleOf = (over: Record<string, unknown>) =>
    panel({
      threads: {
        lone: [],
        waiting: [
          { sessionId: "w1", project: "parks-and-recs", skill: "generalist", since: NOW - MIN, ...over },
        ],
      },
    }).groups[0]?.rows[0]?.title;

  it("never names a thread in line by its branch or its session: it says Needs fixing: no title", () => {
    expect(lineTitleOf({ branch: "claude/project-thread-zgwgq6" })).toBe("Needs fixing: no title");
    expect(lineTitleOf({ sessionId: "cse_01ABCDEFGHJKMNPQRSTVWXYZ12" })).toBe("Needs fixing: no title");
  });

  it("says Needs fixing: no title, never a made-up name or the branch, for an untitled thread", () => {
    expect(titleOf({ branch: "claude/project-thread-0p5qwz", project: "next-game" })).toBe(
      "Needs fixing: no title",
    );
    expect(titleOf({ branch: "fix/export-button" })).toBe("Needs fixing: no title");
    expect(titleOf({ branch: "work" })).toBe("Needs fixing: no title");
  });

  it("says Needs fixing: no title and no role when the role is missing too, and flags the row", () => {
    const [row] =
      panel({ threads: { lone: [lone({ roleMissing: true })], waiting: [] } }).groups[0]?.rows ?? [];
    expect(row).toMatchObject({ title: "Needs fixing: no title and no role", titleMissing: true });
  });

  it("flags no row, and shows the title as it is, when a thread has one", () => {
    const [row] =
      panel({ threads: { lone: [lone({ title: "Fix export" })], waiting: [] } }).groups[0]?.rows ?? [];
    expect(row?.title).toBe("Fix export");
    expect(row).not.toHaveProperty("titleMissing");
  });

  it("never shows the made-up branch code as the name", () => {
    expect(titleOf({ branch: "claude/project-thread-0p5qwz" })).not.toContain("claude/");
  });

  it("prefers the thread's name to its branch", () => {
    expect(titleOf({ title: "Fix the typo", branch: "fix/typo" })).toBe("Fix the typo");
  });
});

describe("the project chat row (fix-thread-names-and-status)", () => {
  const chats = [{ project: "parks-and-recs", sessionId: "c1", since: NOW - MIN, threadId: THREAD }];

  it("is a quiet Project chat row with no role question and no teammate", () => {
    const [chat] = panel({ threads: { lone: [], waiting: [], chats } }).groups[0]?.rows ?? [];
    expect(chat).toMatchObject({
      title: "Project chat",
      state: "quiet",
      stateWords: "Orchestrator",
      steps: [],
    });
    expect(chat?.roleMissing).toBeUndefined();
    expect(chat?.holder).toBeUndefined();
  });

  it("does not count as waiting on you", () => {
    const board = panel({ threads: { lone: [], waiting: [], chats } });
    expect(waitingIn(board.groups)).toBe(0);
  });
});

describe("the links of a row", () => {
  it("has the pull request badge and one Thread link", () => {
    const cloud = changed("builder", { runsIn: "cloud" });
    const f = feature({ pullRequest: "lcnunes09/parks-and-recs#246", threadId: THREAD });
    const [thread] = panel({ rows: cloud, features: [f] }).groups[0]?.rows ?? [];
    expect(thread?.links).toEqual({
      pullRequest: {
        href: "https://github.com/lcnunes09/parks-and-recs/pull/246",
        badge: "PR 246",
        key: "lcnunes09/parks-and-recs#246",
      },
      thread: THREAD_URL,
    });
  });

  it("has no link when the office knows no address", () => {
    const [thread] = panel({ features: [feature()] }).groups[0]?.rows ?? [];
    expect(thread?.links).toEqual({});
  });
});

describe("a thread with no feature", () => {
  it("is a one-step row with the thread's name", () => {
    const l = lone({ stage: "build", teammate: "builder", title: "Fix the typo" });
    const [thread] = panel({ threads: { lone: [l], waiting: [] } }).groups[0]?.rows ?? [];
    expect(thread?.title).toBe("Fix the typo");
    expect(thread?.steps.map((s) => s.label)).toEqual(["Build"]);
  });

  it("reads a feature's name as a title: words apart, first letter capital, as Chat says it", () => {
    for (const [name, title] of [
      ["role-seating", "Role seating"],
      ["smoke_flake", "Smoke flake"],
      ["Export CSV", "Export CSV"],
      ["a--b", "A b"],
    ] as const) {
      expect(readableName(name)).toBe(title);
    }
  });

  it("says Untitled thread and draws no steps when nothing is known", () => {
    const [thread] = panel({ threads: { lone: [lone()], waiting: [] } }).groups[0]?.rows ?? [];
    expect(thread?.title).toBe("Needs fixing: no title");
    expect(thread?.steps).toEqual([]);
  });

  it("keeps a thread with no role chosen as a normal row, flagged, not as one that waits on the owner", () => {
    const l = lone({ roleMissing: true });
    const [thread] = panel({ threads: { lone: [l], waiting: [] } }).groups[0]?.rows ?? [];
    expect(thread).toMatchObject({ roleMissing: true, sessionId: "s1" });
    expect(thread?.state).not.toBe("needs");
  });

  it("puts a thread with no role last in its project, after the threads that work or wait", () => {
    const none = lone({ sessionId: "none", roleMissing: true, since: 1 });
    const asking = lone({
      sessionId: "asking",
      teammate: "reviewer",
      waiting: { kind: "allow", text: "Allow this action", canAnswer: true },
      since: 5,
    });
    const working = lone({ sessionId: "working", teammate: "qa-tester", working: true, since: 9 });
    const ids = panel({ threads: { lone: [none, working, asking], waiting: [] } }).groups[0]?.rows.map(
      (r) => r.sessionId,
    );
    expect(ids).toEqual(["asking", "working", "none"]);
  });

  it("keeps a question open on a thread with no role, and still offers the role", () => {
    const l = lone({
      roleMissing: true,
      waiting: { kind: "allow", text: "Allow this action", canAnswer: true },
    });
    const [thread] = panel({ threads: { lone: [l], waiting: [] } }).groups[0]?.rows ?? [];
    expect(thread).toMatchObject({ state: "needs", stateWords: "Allow this action", roleMissing: true });
    expect(thread?.ask?.kind).toBe("allow");
  });

  it("carries the pull request badge", () => {
    const l = lone({ pullRequest: "lcnunes09/parks-and-recs#9" });
    const [thread] = panel({ threads: { lone: [l], waiting: [] } }).groups[0]?.rows ?? [];
    expect(thread?.links.pullRequest?.badge).toBe("PR 9");
  });
});

describe("threads in line", () => {
  it("say how long they wait for which role, first come first served", () => {
    const waiting = [
      {
        project: "parks-and-recs",
        sessionId: "w1",
        skill: "builder",
        since: NOW - 14 * MIN,
        sessionName: "Builder: Export CSV",
      },
    ];
    const [thread] = panel({ threads: { lone: [], waiting } }).groups[0]?.rows ?? [];
    expect(thread).toMatchObject({ state: "line", title: "Export CSV" });
    expect(thread?.stateWords).toBe("Waiting 14 min for a Builder · first in line");
  });
});

describe("order", () => {
  const two = (): ReturnType<typeof panel> =>
    panel({
      rows: changed("reviewer", { state: "blocked" }),
      features: [
        withoutHolder(feature({ project: "alpha", name: "calm", working: [] })),
        feature({ project: "beta", name: "busy" }),
        feature({ project: "beta", name: "asks", holder: "reviewer", working: [], stage: "review" }),
      ],
    });

  it("lists the project with most waiting on you first, each project once", () => {
    expect(two().groups.map((g) => [g.project, g.waiting])).toEqual([
      ["beta", 1],
      ["alpha", 0],
    ]);
  });

  it("puts waiting on you before working before quiet within a project", () => {
    const beta = two().groups.find((g) => g.project === "beta");
    expect(beta?.rows.map((r) => r.state)).toEqual(["needs", "working"]);
  });
});

describe("free teammates and the filter", () => {
  it("lists free teammates who hold nothing, with their portrait data", () => {
    const { free } = panel({ features: [feature()] });
    expect(free.map((f) => f.name)).toEqual(["Priya", "Iris", "Sam", "Otto"]);
  });

  it("counts everything waiting before any filter, so a hidden project cannot hide an ask", () => {
    const result = panel({
      rows: changed("reviewer", { state: "blocked" }),
      features: [
        feature({ project: "alpha", name: "calm" }),
        feature({ project: "beta", name: "asks", holder: "reviewer", working: [], stage: "review" }),
      ],
    });
    const shown = visibleGroups(result.groups, ["alpha"]);
    expect(shown.map((g) => g.project)).toEqual(["alpha"]);
    expect(waitingIn(result.groups)).toBe(1);
  });

  it("shows every project when none is chosen", () => {
    const result = panel({ features: [feature(), feature({ project: "other", name: "x" })] });
    expect(visibleGroups(result.groups, [])).toHaveLength(2);
  });
});

describe("an agent that holds no thread row", () => {
  it("still shows when it waits on you, so no ask is ever hidden", () => {
    const rows = changed("inbox", { state: "blocked", tool: "Bash", runsIn: "terminal", project: "mail" });
    const result = panel({ rows });
    const group = result.groups.find((g) => g.project === "mail");
    expect(group?.rows[0]).toMatchObject({
      state: "needs",
      title: "Inbox Manager",
      ask: { kind: "allow", tool: "Bash" },
      holder: { agentId: "inbox", name: "Otto" },
    });
    expect(waitingIn(result.groups)).toBe(1);
  });

  it("shows while it works, and then is not listed as free", () => {
    const rows = changed("inbox", { state: "thinking", project: "mail" });
    const result = panel({ rows });
    expect(result.groups.find((g) => g.project === "mail")?.rows[0]).toMatchObject({ state: "working" });
    expect(result.free.map((f) => f.agentId)).not.toContain("inbox");
  });

  it("keeps a reply from an agent with no thread: a quiet row that says it has an answer", () => {
    const rows = changed("inbox", { state: "replied", project: "mail", since: NOW - MIN });
    const result = panel({ rows });
    expect(result.groups.find((g) => g.project === "mail")?.rows[0]).toMatchObject({
      state: "quiet",
      stateWords: "Has an answer for you",
      holder: { agentId: "inbox" },
    });
    expect(waitingIn(result.groups)).toBe(0);
    expect(result.free.map((f) => f.agentId)).not.toContain("inbox");
  });

  it("is not drawn twice when a thread row already holds it", () => {
    const rows = changed("builder", { state: "blocked", project: "parks-and-recs" });
    const result = panel({ rows, features: [feature()] });
    expect(result.groups.flatMap((g) => g.rows)).toHaveLength(1);
  });

  it("uses the name of the thread when it has one", () => {
    const rows = changed("inbox", {
      state: "thinking",
      project: "mail",
      sessionName: "Builder: morning mail",
    });
    expect(panel({ rows }).groups[0]?.rows[0]?.title).toBe("morning mail");
  });
});

describe("what a working row says it does", () => {
  it("says what the teammate is doing, in the office's words for the tool", () => {
    const rows = changed("builder", { state: "calling_tool", tool: "Edit", lastHeardAt: NOW - MIN });
    const [thread] = panel({ rows, features: [feature()] }).groups[0]?.rows ?? [];
    expect(thread).toMatchObject({ state: "working", stateWords: "Working", doing: "Editing a file" });
  });

  it("says there is no news when the office has not heard from a working teammate for a while", () => {
    const rows = changed("builder", { state: "thinking", lastHeardAt: NOW - 12 * MIN });
    const [thread] = panel({ rows, features: [feature()] }).groups[0]?.rows ?? [];
    expect(thread).toMatchObject({ state: "quiet", stateWords: "No news for 12 min" });
  });

  it("keeps saying what the teammate was doing while there is no news", () => {
    const rows = changed("builder", { state: "calling_tool", tool: "Bash", lastHeardAt: NOW - 12 * MIN });
    const [thread] = panel({ rows, features: [feature()] }).groups[0]?.rows ?? [];
    expect(thread).toMatchObject({ state: "quiet", doing: "Running a command" });
  });
});

describe("two features held by one teammate each keep their own thread's state", () => {
  const two = () => [
    feature({
      name: "alpha",
      sessionId: "sa",
      live: { state: "blocked", tool: "Bash", lastEventAt: NOW - MIN },
    }),
    feature({
      name: "beta",
      sessionId: "sb",
      live: { state: "calling_tool", tool: "Edit", lastEventAt: NOW - MIN },
    }),
  ];
  const rowsOf = (result: ReturnType<typeof panel>) =>
    new Map(result.groups.flatMap((g) => g.rows).map((r) => [r.title, r]));

  it("shows the ask only on the feature whose thread asked", () => {
    // The teammate's own row says blocked (one of its threads asks), which says nothing about which one.
    const rows = changed("builder", { state: "blocked", tool: "Bash", runsIn: "terminal" });
    const byTitle = rowsOf(panel({ rows, features: two() }));
    expect(byTitle.get("Alpha")).toMatchObject({ state: "needs", sessionId: "sa", ask: { kind: "allow" } });
    expect(byTitle.get("Beta")).toMatchObject({ state: "working", sessionId: "sb", doing: "Editing a file" });
    expect(byTitle.get("Beta")?.ask).toBeUndefined();
  });

  it("a feature whose thread replied is a quiet row, not Working", () => {
    const rows = changed("builder", { state: "thinking", lastHeardAt: NOW - MIN });
    const replied = feature({ sessionId: "sr", live: { state: "replied", lastEventAt: NOW - MIN } });
    const [row] = panel({ rows, features: [replied] }).groups[0]?.rows ?? [];
    expect(row).toMatchObject({ state: "quiet", stateWords: "Has an answer for you" });
    expect(row?.doing).toBeUndefined();
  });
});

describe("each thread says what it does itself", () => {
  const live = (state: "calling_tool" | "thinking" | "replied", tool?: string) => ({
    state,
    ...(tool === undefined ? {} : { tool }),
    lastEventAt: NOW - MIN,
  });

  it("does not show what the teammate's other thread is doing", () => {
    // The teammate's own row says Bash (its newest thread), but this thread is only editing.
    const rows = changed("generalist", { state: "calling_tool", tool: "Bash", lastHeardAt: NOW - MIN });
    const result = panel({
      rows,
      threads: {
        lone: [
          lone({ sessionId: "a", live: live("calling_tool", "Bash") }),
          lone({ sessionId: "b", live: live("calling_tool", "Edit") }),
        ],
        waiting: [],
      },
    });
    const byKey = new Map(result.groups.flatMap((g) => g.rows).map((r) => [r.key, r]));
    expect(byKey.get("thread:a")?.doing).toBe("Running a command");
    expect(byKey.get("thread:b")?.doing).toBe("Editing a file");
  });

  it("shows no activity for a thread whose own notes say nothing, even if its teammate is busy", () => {
    const rows = changed("generalist", { state: "calling_tool", tool: "Bash", lastHeardAt: NOW - MIN });
    const [thread] = panel({ rows, threads: { lone: [lone()], waiting: [] } }).groups[0]?.rows ?? [];
    expect(thread?.doing).toBeUndefined();
  });

  it("a thread that replied is quiet, whatever its teammate does", () => {
    const rows = changed("generalist", { state: "thinking", lastHeardAt: NOW - MIN });
    const [thread] =
      panel({ rows, threads: { lone: [lone({ live: live("replied") })], waiting: [] } }).groups[0]?.rows ??
      [];
    expect(thread).toMatchObject({ state: "quiet", stateWords: "Has an answer for you" });
    expect(thread?.doing).toBeUndefined();
  });

  it("never repeats the thread's title and role in the activity words", () => {
    const rows = changed("builder", {
      state: "thinking",
      lastHeardAt: NOW - MIN,
      sessionName: "Builder: fix the typo",
    });
    const [thread] = panel({ rows, features: [feature()] }).groups[0]?.rows ?? [];
    expect(thread?.doing).toBe("Thinking");
  });
});

describe("a quiet row says how its teammate is", () => {
  it("says it has an answer when the thread has an answer for you", () => {
    const rows = changed("generalist", { state: "replied" });
    const [thread] =
      panel({
        rows,
        threads: {
          lone: [lone({ working: false, live: { state: "replied", lastEventAt: NOW - MIN } })],
          waiting: [],
        },
      }).groups[0]?.rows ?? [];
    expect(thread).toMatchObject({ state: "quiet", stateWords: "Has an answer for you" });
  });

  it("says Thinking when that is all the office knows about the work", () => {
    const rows = changed("builder", { state: "thinking", lastHeardAt: NOW - MIN });
    const [thread] = panel({ rows, features: [feature()] }).groups[0]?.rows ?? [];
    expect(thread).toMatchObject({ state: "working", doing: "Thinking" });
  });
});

describe("the Archive (clear-stale-approvals)", () => {
  const HOUR = 60 * MIN;
  const asking = (at: number): ThreadBoard => ({
    lone: [
      lone({
        working: false,
        waiting: { kind: "needs-you", text: "Needs you", canAnswer: false },
        live: { state: "blocked", lastEventAt: at },
      }),
    ],
    waiting: [],
  });

  it("keeps an ask that waited 2 hours at home", () => {
    const result = panel({ threads: asking(NOW - 2 * HOUR) });
    expect(waitingIn(result.groups)).toBe(1);
    expect(result.archived).toHaveLength(0);
  });

  it("moves an ask that is 4 hours quiet to the Archive and out of the count", () => {
    const result = panel({ threads: asking(NOW - 4 * HOUR) });
    expect(waitingIn(result.groups)).toBe(0);
    expect(result.groups).toHaveLength(0);
    expect(result.archived.map((a) => [a.row.key, a.reason])).toEqual([["thread:s1", "quiet"]]);
  });

  it("brings it home at once when the thread speaks again", () => {
    const result = panel({ threads: asking(NOW - MIN) });
    expect(waitingIn(result.groups)).toBe(1);
    expect(result.archived).toHaveLength(0);
  });

  it("archives a finished step whose pull request is merged, and never counts it", () => {
    const done = withoutHolder(
      feature({
        waiting: "spec",
        canApprove: false,
        working: [],
        steps: [{ stage: "spec", seen: true, teammate: "spec-writer", working: false, pullRequest: "o/r#7" }],
      }),
    );
    const facts = new Map([["o/r#7", { state: "merged" as const }]]);
    const result = buildThreadPanel({
      rows: team,
      features: [done],
      threads: NO_THREADS,
      names: {},
      now: NOW,
      pullRequestFacts: facts,
    });
    expect(waitingIn(result.groups)).toBe(0);
    expect(result.archived[0]).toMatchObject({ reason: "merged" });
  });

  it("archives a row waiting in line for the next teammate once its pull request is merged", () => {
    const between = withoutHolder(
      feature({
        working: [],
        waitingFor: "review",
        pullRequest: "o/r#316",
        steps: [{ stage: "build", seen: true, teammate: "builder", working: false, pullRequest: "o/r#316" }],
      }),
    );
    const build = (facts: Map<string, { state: "open" | "merged" }>) =>
      buildThreadPanel({
        rows: team,
        features: [between],
        threads: NO_THREADS,
        names: {},
        now: NOW,
        pullRequestFacts: facts,
      });
    expect(build(new Map([["o/r#316", { state: "open" }]])).archived).toHaveLength(0);
    expect(build(new Map()).archived).toHaveLength(0);
    expect(build(new Map([["o/r#316", { state: "merged" }]])).archived[0]).toMatchObject({
      reason: "merged",
    });
  });

  describe("a quiet row whose pull request ended", () => {
    const quietFeature = withoutHolder(
      feature({
        working: [],
        steps: [
          { stage: "spec", seen: true, teammate: "spec-writer", working: false, pullRequest: "o/r#326" },
        ],
        pullRequest: "o/r#326",
      }),
    );
    const build = (facts: Map<string, { state: "open" | "merged" | "closed" }>, rowFeature = quietFeature) =>
      buildThreadPanel({
        rows: team,
        features: [rowFeature],
        threads: NO_THREADS,
        names: {},
        now: NOW,
        pullRequestFacts: facts,
      });

    it("shows as Quiet while the pull request is open, and stays at home", () => {
      const result = build(new Map([["o/r#326", { state: "open" }]]));
      expect(result.groups[0]?.rows[0]).toMatchObject({ stateWords: "Quiet" });
      expect(result.archived).toHaveLength(0);
    });

    it("moves to the Archive once the pull request is merged", () => {
      const result = build(new Map([["o/r#326", { state: "merged" }]]));
      expect(result.groups).toHaveLength(0);
      expect(result.archived[0]).toMatchObject({ reason: "merged" });
    });

    it("moves to the Archive once the pull request is closed without merging", () => {
      expect(build(new Map([["o/r#326", { state: "closed" }]])).archived[0]).toMatchObject({
        reason: "closed",
      });
    });

    it("brings the row home when its thread speaks well after the merge", () => {
      const spoke = { ...quietFeature, lastSeenAt: NOW - MIN };
      const result = build(new Map([["o/r#326", { state: "merged", at: NOW - 3 * 60 * MIN }]]), spoke);
      expect(result.archived).toHaveLength(0);
      expect(result.groups).toHaveLength(1);
    });

    it("also archives a quiet thread with no feature once its pull request is merged", () => {
      const threads: ThreadBoard = {
        lone: [lone({ working: false, pullRequest: "o/r#326" })],
        waiting: [],
      };
      const run = (state: "open" | "merged") =>
        buildThreadPanel({
          rows: team,
          features: [],
          threads,
          names: {},
          now: NOW,
          pullRequestFacts: new Map([["o/r#326", { state }]]),
        });
      expect(run("open").archived).toHaveLength(0);
      expect(run("merged").archived[0]).toMatchObject({ reason: "merged" });
    });

    it("does not archive a quiet row on quiet time alone (only its pull request settles it)", () => {
      expect(build(new Map()).archived).toHaveLength(0);
    });
  });

  describe("quiet and answered rows with no pull request (clear-stale-rows)", () => {
    const run = (threads: ThreadBoard, rows: AgentRow[] = team) =>
      buildThreadPanel({ rows, features: [], threads, names: {}, now: NOW, pullRequestFacts: new Map() });
    const quietThread = (minutes: number, over: Partial<LoneRow> = {}): ThreadBoard => ({
      lone: [lone({ working: false, live: { state: "replied", lastEventAt: NOW - minutes * MIN }, ...over })],
      waiting: [],
    });

    it("archives a plain thread with an answer at 2 minutes and says how long", () => {
      expect(run(quietThread(1)).archived).toHaveLength(0);
      expect(run(quietThread(2)).archived[0]).toMatchObject({ reason: "quiet", after: 2 * MIN });
    });

    it("keeps a thread that asks a question for 4 hours", () => {
      const asking = (minutes: number): ThreadBoard => ({
        lone: [
          lone({
            working: false,
            waiting: { kind: "needs-you", text: "Needs you", canAnswer: false },
            live: { state: "blocked", lastEventAt: NOW - minutes * MIN },
          }),
        ],
        waiting: [],
      });
      expect(run(asking(180)).archived).toHaveLength(0);
      expect(run(asking(240)).archived[0]).toMatchObject({ reason: "quiet", after: 4 * 60 * MIN });
    });

    it("keeps a thread with an open pull request at home past 45 minutes", () => {
      const threads = quietThread(2 * 60, { pullRequest: "o/r#7" });
      const open = buildThreadPanel({
        rows: team,
        features: [],
        threads,
        names: {},
        now: NOW,
        pullRequestFacts: new Map([["o/r#7", { state: "open" }]]),
      });
      expect(open.archived).toHaveLength(0);
    });

    it("counts a silent thread's own quiet time while the teammate's other threads keep talking", () => {
      const busy = changed("generalist", { lastHeardAt: NOW - MIN });
      expect(run(quietThread(60), busy).archived[0]).toMatchObject({ reason: "quiet" });
    });
  });

  describe("a pull request found by a direct look-up (clear-stale-rows)", () => {
    const withPr = (agoMin = 3 * 24 * 60): ThreadBoard => ({
      lone: [
        lone({
          working: false,
          pullRequest: "o/r#9",
          live: { state: "replied", lastEventAt: NOW - agoMin * MIN },
        }),
      ],
      waiting: [],
    });
    const run = (facts: Map<string, { state: "merged" | "open" }>, agoMin?: number) =>
      buildThreadPanel({
        rows: team,
        features: [],
        threads: withPr(agoMin),
        names: {},
        now: NOW,
        pullRequestFacts: facts,
      });

    it("moves a row whose old pull request was found merged to the Archive as merged", () => {
      const result = run(new Map([["o/r#9", { state: "merged" }]]));
      expect(result.groups).toHaveLength(0);
      expect(result.archived[0]).toMatchObject({ reason: "merged" });
    });

    it("keeps a row whose pull request could not be read, with no health chip and no claim", () => {
      const result = run(new Map(), 10);
      expect(result.archived).toHaveLength(0);
      const row = result.groups[0]?.rows[0];
      expect(row).toBeDefined();
      expect(row?.health).toBeUndefined();
      expect(row?.stateWords).not.toMatch(/Reviewer/);
    });
  });

  describe("rows waiting in line with no pull request (cleanup-gaps)", () => {
    const HOUR_MS = 60 * MIN;
    const lineThread = (over: Record<string, unknown>): ThreadBoard => ({
      lone: [],
      waiting: [
        { sessionId: "w1", project: "parks-and-recs", skill: "builder", since: NOW - 6 * HOUR_MS, ...over },
      ],
    });
    const betweenSteps = (lastSeenAt: number, pullRequest?: string): FeatureView =>
      withoutHolder(
        feature({
          working: [],
          waitingFor: "qa",
          lastSeenAt,
          ...(pullRequest !== undefined ? { pullRequest } : {}),
          steps: [
            {
              stage: "build",
              seen: true,
              teammate: "builder",
              working: false,
              ...(pullRequest !== undefined ? { pullRequest } : {}),
            },
          ],
        }),
      );

    it("archives a thread that waited for a seat and has been quiet for 4 hours", () => {
      const result = panel({ threads: lineThread({ lastHeardAt: NOW - 5 * HOUR_MS }) });
      expect(result.groups).toHaveLength(0);
      expect(result.archived.map((a) => [a.row.key, a.reason])).toEqual([["line:w1", "quiet"]]);
    });

    it("keeps a thread that has waited only a short while at home", () => {
      const result = panel({ threads: lineThread({ since: NOW - 30 * MIN, lastHeardAt: NOW - 2 * MIN }) });
      expect(result.archived).toHaveLength(0);
      expect(result.groups[0]?.rows[0]).toMatchObject({ state: "line" });
    });

    it("counts a line thread's wait as quiet time when no note time is known", () => {
      expect(panel({ threads: lineThread({}) }).archived[0]).toMatchObject({ reason: "quiet" });
    });

    it("brings the row home again when the thread speaks", () => {
      const result = panel({ threads: lineThread({ lastHeardAt: NOW - MIN }) });
      expect(result.archived).toHaveLength(0);
    });

    it("archives a feature row waiting for the next teammate with no pull request after 4 quiet hours", () => {
      expect(panel({ features: [betweenSteps(NOW - 5 * HOUR_MS)] }).archived[0]).toMatchObject({
        reason: "quiet",
      });
      expect(panel({ features: [betweenSteps(NOW - HOUR_MS)] }).archived).toHaveLength(0);
    });

    it("still lets only the pull request settle a line row that has one", () => {
      const f = betweenSteps(NOW - 30 * HOUR_MS, "o/r#9");
      expect(panel({ features: [f] }).archived).toHaveLength(0);
    });
  });

  describe("rows that only say 'Has an answer for you'", () => {
    const HOUR_MS = 60 * MIN;
    const answered = (lastEventAt: number, pullRequest?: string): FeatureView =>
      withoutHolder(
        feature({
          working: ["builder"],
          ...(pullRequest !== undefined ? { pullRequest } : {}),
          steps: [
            {
              stage: "build",
              seen: true,
              teammate: "builder",
              working: false,
              ...(pullRequest !== undefined ? { pullRequest } : {}),
            },
          ],
          live: { state: "replied", lastEventAt },
          lastSeenAt: lastEventAt,
        }),
      );
    const build = (f: FeatureView, facts = new Map<string, { state: "merged" | "open" }>()) =>
      buildThreadPanel({
        rows: team,
        features: [f],
        threads: NO_THREADS,
        names: {},
        now: NOW,
        pullRequestFacts: facts,
      });

    it("archives an answered row once its pull request is merged", () => {
      const result = build(answered(NOW - 10 * MIN, "o/r#363"), new Map([["o/r#363", { state: "merged" }]]));
      expect(result.groups).toHaveLength(0);
      expect(result.archived[0]).toMatchObject({ reason: "merged" });
    });

    it("keeps a fresh answer at home while its pull request is open", () => {
      const result = build(answered(NOW - 10 * MIN, "o/r#363"), new Map([["o/r#363", { state: "open" }]]));
      expect(result.archived).toHaveLength(0);
    });

    it("archives an answer nobody has opened for 2 minutes, with no pull request at all", () => {
      expect(build(answered(NOW - 5 * HOUR_MS)).archived[0]).toMatchObject({ reason: "quiet" });
      expect(build(answered(NOW - 2 * MIN)).archived[0]).toMatchObject({ reason: "quiet", after: 2 * MIN });
      expect(build(answered(NOW - 1 * MIN)).archived).toHaveLength(0);
    });

    it("keeps an answer that has an open pull request at home for as long as it is open", () => {
      const open = new Map([["o/r#363", { state: "open" as const }]]);
      expect(build(answered(NOW - 2 * HOUR_MS, "o/r#363"), open).archived).toHaveLength(0);
    });

    it("does not let the teammate's other threads keep a finished answer at home", () => {
      // The same teammate is busy on another thread, so her own row was heard from a minute ago. That is not news
      // from this finished thread, which has been quiet for 5 hours.
      const busyTeammate = changed("builder", { lastHeardAt: NOW - MIN });
      const result = buildThreadPanel({
        rows: busyTeammate,
        features: [answered(NOW - 5 * HOUR_MS)],
        threads: NO_THREADS,
        names: {},
        now: NOW,
        pullRequestFacts: new Map(),
      });
      expect(result.archived[0]).toMatchObject({ reason: "quiet" });
    });

    it("does not let the teammate's other threads keep a finished plain thread at home", () => {
      const busyTeammate = changed("generalist", { lastHeardAt: NOW - MIN });
      const result = buildThreadPanel({
        rows: busyTeammate,
        features: [],
        threads: {
          lone: [lone({ working: false, live: { state: "replied", lastEventAt: NOW - 5 * HOUR_MS } })],
          waiting: [],
        },
        names: {},
        now: NOW,
        pullRequestFacts: new Map(),
      });
      expect(result.archived[0]).toMatchObject({ reason: "quiet" });
    });
  });

  it("makes no claim about a pull request it knows nothing about", () => {
    const done = withoutHolder(
      feature({
        waiting: "spec",
        canApprove: false,
        working: [],
        steps: [{ stage: "spec", seen: true, teammate: "spec-writer", working: false, pullRequest: "o/r#7" }],
      }),
    );
    const result = panel({ features: [done] });
    expect(waitingIn(result.groups)).toBe(1);
    expect(result.archived).toHaveLength(0);
  });

  it("never archives work that is still going", () => {
    const result = panel({ features: [feature({ lastSeenAt: NOW - 9 * HOUR })] });
    expect(result.groups[0]?.rows[0]?.state).toBe("working");
    expect(result.archived).toHaveLength(0);
  });
});

describe("what each count means (one phase per row, one set of rows for every number)", () => {
  const busy = { state: "calling_tool", tool: "Bash", lastEventAt: NOW } as const;
  const silent = { state: "calling_tool", tool: "Bash", lastEventAt: NOW - 10 * MIN } as const;
  const answered = { state: "replied", lastEventAt: NOW } as const;
  /** The list a busy day makes: every kind of row there is. */
  const day = () =>
    panel({
      rows: changed("builder", { state: "calling_tool", tool: "Bash" }),
      features: [
        feature({ name: "running-one", live: busy }),
        feature({ name: "running-two", live: busy }),
        // Build is done and nobody has picked up the review yet, so it waits for a Reviewer.
        ...["review-one", "review-two"].map((name) =>
          withoutHolder(feature({ name, working: [], waitingFor: "review" })),
        ),
        // The same for a QA tester, which counts as review too.
        withoutHolder(feature({ name: "qa-one", working: [], waitingFor: "qa" })),
        // Review is done, so it waits for the next role, which is not a review.
        withoutHolder(feature({ name: "to-build", working: [], waitingFor: "build" })),
        feature({ name: "no-news", live: silent }),
        feature({ name: "replied", working: [], live: answered }),
      ],
      threads: {
        lone: [lone({ sessionId: "plain", teammate: "builder", live: busy })],
        waiting: [
          {
            project: "parks-and-recs",
            sessionId: "line-1",
            skill: "reviewer",
            since: NOW - 4 * MIN,
          },
        ],
      },
    });

  it("gives every row exactly one phase, and the phases add up to the rows", () => {
    const shown = day();
    const rows = shown.groups.flatMap((g) => g.rows);
    const counts = panelCounts(shown);
    expect(Object.values(counts).reduce((n, c) => n + c, 0)).toBe(rows.length);
  });

  it("says working only for rows a teammate is on and the office heard from lately", () => {
    const shown = day();
    expect(workingIn(shown)).toBe(3);
    const counts = panelCounts(shown);
    expect(counts.working).toBe(3);
    expect(counts.silent).toBe(1);
  });

  it("names the rows that wait for a reviewer or a QA tester as in review, apart from working", () => {
    expect(panelCounts(day()).review).toBe(3);
    expect(panelCounts(day()).between).toBe(1);
  });

  it("names a thread waiting in line as waiting, and a reply as answered", () => {
    const counts = panelCounts(day());
    expect(counts.seat).toBe(1);
    expect(counts.answered).toBe(1);
  });

  it("says it in plain words, a phase with no rows left out", () => {
    expect(phaseWords(panelCounts(day()))).toEqual([
      "3 working",
      "3 in review",
      "1 between steps",
      "1 waiting",
      "1 no news",
      "1 answered",
    ]);
    expect(phaseWords(panelCounts(panel({})))).toEqual([]);
  });

  it("gives a project's header the counts of its own rows", () => {
    const shown = day();
    const group = shown.groups[0];
    expect(group?.counts).toEqual(panelCounts(shown));
    expect(group?.rows.filter(isWorkingRow)).toHaveLength(group?.working ?? -1);
  });
});

describe("a row finished by a published release (finish-release-row-when-published)", () => {
  const shipSteps: FeatureView["steps"] = [
    { stage: "build", seen: true, teammate: "builder", working: false },
    { stage: "review", seen: true, teammate: "reviewer", working: false },
    { stage: "ship", seen: true, teammate: "release-keeper", working: false, done: true },
  ];
  const PUBLISHED_AT = NOW - 20 * MIN;
  const rosaRow = (over: Partial<FeatureView> = {}): FeatureView =>
    withoutHolder(
      feature({
        name: "next-release",
        stage: "ship",
        steps: shipSteps,
        working: [],
        live: { state: "replied", lastEventAt: PUBLISHED_AT + 2 * MIN },
        lastSeenAt: PUBLISHED_AT + 2 * MIN,
        sessionId: "rosa",
        published: {
          version: "v0.17.0",
          at: PUBLISHED_AT,
          link: "https://github.com/o/r/releases/tag/v0.17.0",
        },
        ...over,
      }),
    );
  const build = (f: FeatureView) =>
    buildThreadPanel({ rows: team, features: [f], threads: NO_THREADS, names: {}, now: NOW });

  it("moves to the Archive as Published v0.17.0, with Ship done, not asking for anything", () => {
    const result = build(rosaRow());
    expect(result.groups).toHaveLength(0);
    const [archived] = result.archived;
    expect(archived).toMatchObject({ reason: "published", at: PUBLISHED_AT });
    expect(archived?.row.stateWords).toBe("Published v0.17.0");
    expect(archived?.row.steps.map((s) => [s.label, s.tone]).pop()).toEqual(["Ship", "done"]);
    expect(archived?.row.approve).toBeUndefined();
    expect(archived?.row.ask).toBeUndefined();
  });

  it("links to the published release and its thread", () => {
    const [archived] = build(
      rosaRow({
        steps: shipSteps.map((s) => (s.stage === "ship" ? { ...s, threadId: THREAD } : s)),
        live: { state: "replied", runsIn: "cloud", lastEventAt: PUBLISHED_AT + 2 * MIN },
      }),
    ).archived;
    expect(archived?.row.links.release).toBe("https://github.com/o/r/releases/tag/v0.17.0");
    expect(archived?.row.links.thread).toBeDefined();
  });

  it("never links an address that is not secure", () => {
    const [archived] = build(
      rosaRow({ published: { version: "v0.17.0", at: PUBLISHED_AT, link: "javascript:alert(1)" } }),
    ).archived;
    expect(archived?.row.links.release).toBeUndefined();
  });

  it("is quiet: nothing counts as waiting and no row is left at home", () => {
    const result = build(rosaRow());
    expect(waitingIn(result.groups)).toBe(0);
    expect(result.groups.flatMap((g) => g.rows)).toHaveLength(0);
  });

  it("closing news within 15 minutes of the publish keeps it archived", () => {
    const result = build(rosaRow({ live: { state: "replied", lastEventAt: PUBLISHED_AT + 14 * MIN } }));
    expect(result.archived[0]?.reason).toBe("published");
  });

  it("news an hour later brings it home, as ordinary work", () => {
    const f = rosaRow({
      published: { version: "v0.17.0", at: NOW - 3 * 60 * MIN },
      live: { state: "replied", lastEventAt: NOW - 1 * MIN },
      lastSeenAt: NOW - 1 * MIN,
    });
    const result = build(f);
    expect(result.archived).toHaveLength(0);
    expect(result.groups[0]?.rows[0]?.stateWords).toBe("Has an answer for you");
  });
});

describe("what a release row says before it is finished (finish-release-row-when-published)", () => {
  const asked = (state: "ready" | "held" | "stopped", extra: { reason?: string; link?: string } = {}) =>
    ({
      open: state === "ready" || state === "stopped" ? [entry(state, extra)] : [],
      held: state === "held" ? [entry(state, extra)] : [],
      done: [],
    }) as unknown as NonNullable<ThreadPanelInput["releases"]>;
  const entry = (state: string, extra: object) => ({
    id: "e1",
    repo: "o/parks-and-recs",
    version: "v0.17.0",
    state,
    askedBy: { thread: "rosa", role: "release keeper", at: 1, pickedUpAt: 2, recognised: true },
    ...extra,
  });
  const rosaRow = withoutHolder(
    feature({
      name: "next-release",
      stage: "ship",
      steps: [{ stage: "ship", seen: true, teammate: "release-keeper", working: false }],
      working: [],
      live: { state: "replied", lastEventAt: NOW - MIN },
      lastSeenAt: NOW - MIN,
      sessionId: "rosa",
    }),
  );
  const words = (releases?: ThreadPanelInput["releases"]) =>
    buildThreadPanel({
      rows: team,
      features: [rosaRow],
      threads: NO_THREADS,
      names: {},
      now: NOW,
      ...(releases === undefined ? {} : { releases }),
    }).groups[0]?.rows[0]?.stateWords;

  it("says the release waits for you, is on hold, was stopped with the reason, or saved as a draft", () => {
    expect(words(asked("ready"))).toBe("Release is waiting for you");
    expect(words(asked("held"))).toBe("Release on hold");
    expect(words(asked("stopped", { reason: "A check failed." }))).toBe("Release stopped: A check failed.");
    expect(words(asked("stopped", { reason: "GitHub did not answer.", link: "https://x" }))).toBe(
      "Saved as a draft",
    );
  });

  it("keeps its usual words when no card belongs to the row", () => {
    expect(words(undefined)).toBe("Has an answer for you");
    expect(words({ open: [], held: [], done: [] })).toBe("Has an answer for you");
  });
});

describe("pull request health on rows (show-pull-request-health)", () => {
  const REF = "o/r#7";
  const withPr = (over: Partial<FeatureView> = {}) => feature({ pullRequest: REF, ...over });
  const build = (
    features: FeatureView[],
    health: ReadonlyMap<string, "conflicts" | "failing" | "running" | "ready">,
    facts?: Map<string, { state: "open" | "merged" }>,
    threads: ThreadBoard = NO_THREADS,
    readAt?: ReadonlyMap<string, number>,
  ) =>
    buildThreadPanel({
      rows: team,
      features,
      threads,
      names: {},
      now: NOW,
      pullRequestHealth: health,
      ...(readAt !== undefined ? { pullRequestReadAt: readAt } : {}),
      ...(facts !== undefined ? { pullRequestFacts: facts } : {}),
    });
  const firstRow = (result: ReturnType<typeof build>) => result.groups[0]?.rows[0];

  it("puts the status of its pull request on a row that has the badge", () => {
    const result = build([withPr()], new Map([["o/r#7", "failing"]]));
    expect(firstRow(result)?.health).toBe("failing");
    expect(firstRow(result)?.links.pullRequest?.badge).toBe("PR 7");
  });

  it("finds the status by the badge's key in any letter case", () => {
    const result = build([withPr({ pullRequest: "O/R#7" })], new Map([["o/r#7", "conflicts"]]));
    expect(firstRow(result)?.health).toBe("conflicts");
  });

  it("shows no status on a row without a pull request, or for a pull request nothing was read for", () => {
    expect(firstRow(build([feature()], new Map([["o/r#7", "ready"]])))?.health).toBeUndefined();
    expect(firstRow(build([withPr()], new Map()))?.health).toBeUndefined();
  });

  it("gives every row with the same pull request the same status", () => {
    const threads: ThreadBoard = { lone: [lone({ pullRequest: REF, sessionId: "s2" })], waiting: [] };
    const result = build([withPr()], new Map([["o/r#7", "ready"]]), undefined, threads);
    const rows = result.groups.flatMap((g) => g.rows);
    expect(rows).toHaveLength(2);
    expect(rows.map((r) => r.health)).toEqual(["ready", "ready"]);
  });

  it("gives archived work no status", () => {
    const merged = new Map([["o/r#7", { state: "merged" as const }]]);
    const done = withoutHolder(withPr({ waiting: "spec", canApprove: false, working: [], stage: "spec" }));
    const result = build([done], new Map([["o/r#7", "ready"]]), merged);
    expect(result.archived).toHaveLength(1);
    expect(result.archived[0]?.row.health).toBeUndefined();
  });

  describe("checks running", () => {
    const running = new Map([["o/r#7", "running" as const]]);

    it("puts running on the row, with its age only once the reading is over 5 minutes behind", () => {
      const fresh = build([withPr()], running, undefined, NO_THREADS, new Map([["o/r#7", NOW - 4 * 60_000]]));
      expect(firstRow(fresh)).toMatchObject({ health: "running" });
      expect(firstRow(fresh)?.healthReadMinutes).toBeUndefined();
      const behind = build(
        [withPr()],
        running,
        undefined,
        NO_THREADS,
        new Map([["o/r#7", NOW - 7 * 60_000]]),
      );
      expect(firstRow(behind)?.healthReadMinutes).toBe(7);
    });

    it("never shows an age for another status", () => {
      const result = build(
        [withPr()],
        new Map([["o/r#7", "ready" as const]]),
        undefined,
        NO_THREADS,
        new Map([["o/r#7", NOW - 9 * 60_000]]),
      );
      expect(firstRow(result)?.healthReadMinutes).toBeUndefined();
    });

    it("on her list keeps the approval line and adds the chip, without changing any count", () => {
      const waiting = (): FeatureView =>
        withoutHolder(withPr({ waiting: "build", canApprove: false, working: [], stage: "build" }));
      const plain = build([waiting()], new Map());
      const withRunning = build([waiting()], running);
      expect(firstRow(withRunning)).toMatchObject({ state: "needs", health: "running" });
      expect(firstRow(withRunning)?.readyToMerge).toBeUndefined();
      expect(withRunning.groups.map((g) => [g.waiting, g.working])).toEqual(
        plain.groups.map((g) => [g.waiting, g.working]),
      );
      expect(withRunning.groups.flatMap((g) => g.rows).length).toBe(
        plain.groups.flatMap((g) => g.rows).length,
      );
    });
  });

  describe("on her list", () => {
    const waitingOnPr = (): FeatureView =>
      withoutHolder(withPr({ waiting: "build", canApprove: false, working: [], stage: "build" }));

    it("keeps the approval line and shows the ready chip on the pull request line", () => {
      const result = build([waitingOnPr()], new Map([["o/r#7", "ready"]]));
      expect(firstRow(result)).toMatchObject({ state: "needs", health: "ready" });
      expect(firstRow(result)?.readyToMerge).toBeUndefined();
    });

    it("leaves the line alone for conflicts and failing checks, which keep their chip", () => {
      for (const status of ["conflicts", "failing"] as const) {
        const result = build([waitingOnPr()], new Map([["o/r#7", status]]));
        expect(firstRow(result)?.readyToMerge).toBeUndefined();
        expect(firstRow(result)?.health).toBe(status);
      }
    });

    it("rewords a row that is not waiting on her, and keeps its frame and place", () => {
      const ready = build([withPr()], new Map([["o/r#7", "ready"]]));
      const plain = build([withPr()], new Map());
      expect(firstRow(ready)?.readyToMerge).toBe(true);
      expect(firstRow(ready)?.health).toBe("ready");
      expect(firstRow(ready)?.state).toBe(firstRow(plain)?.state);
      expect(firstRow(ready)?.doing).toBe(firstRow(plain)?.doing);
      expect(ready.groups.map((g) => g.rows.map((r) => r.key))).toEqual(
        plain.groups.map((g) => g.rows.map((r) => r.key)),
      );
      expect(panelCounts(ready)).toEqual(panelCounts(plain));
    });

    it("does not reword a row that is not ready", () => {
      for (const status of ["conflicts", "failing", "running"] as const) {
        const result = build([withPr()], new Map([["o/r#7", status]]));
        expect(firstRow(result)?.readyToMerge).toBeUndefined();
      }
    });
  });

  it("changes no count, no waiting state and no order for any status", () => {
    const features = [
      withoutHolder(withPr({ waiting: "build", canApprove: false, working: [], stage: "build" })),
    ];
    const plain = build(features, new Map());
    for (const status of ["conflicts", "failing", "ready"] as const) {
      const result = build(features, new Map([["o/r#7", status]]));
      expect(panelCounts(result)).toEqual(panelCounts(plain));
      expect(waitingIn(result.groups)).toBe(waitingIn(plain.groups));
      expect(result.groups.map((g) => g.rows.map((r) => [r.key, r.state]))).toEqual(
        plain.groups.map((g) => g.rows.map((r) => [r.key, r.state])),
      );
    }
  });
});

describe("one line per pull request on a row (show-one-line-per-pull-request)", () => {
  type Status = "conflicts" | "failing" | "ready";
  type Facts = Map<string, { state: "open" | "merged" | "closed" }>;
  const waitingOn = (refs: string[], over: Partial<FeatureView> = {}): FeatureView =>
    withoutHolder(
      feature({
        pullRequest: refs[0] as string,
        pullRequests: refs,
        waiting: "build",
        canApprove: false,
        working: [],
        stage: "build",
        ...over,
      }),
    );
  const working = (refs: string[]): FeatureView =>
    feature({ pullRequest: refs[0] as string, pullRequests: refs });
  const build = (
    features: FeatureView[],
    facts: Facts,
    health: ReadonlyMap<string, Status> = new Map(),
    threads: ThreadBoard = NO_THREADS,
  ) =>
    buildThreadPanel({
      rows: team,
      features,
      threads,
      names: {},
      now: NOW,
      pullRequestFacts: facts,
      pullRequestHealth: health,
    });
  const first = (result: ReturnType<typeof build>) => result.groups[0]?.rows[0];
  const open = (...refs: string[]): Facts =>
    new Map(refs.map((r) => [r.toLowerCase(), { state: "open" as const }]));

  it("gives each open pull request a line, newest first, with its own status", () => {
    const result = build(
      [working(["o/r#247", "o/r#246"])],
      open("o/r#246", "o/r#247"),
      new Map<string, Status>([
        ["o/r#246", "ready"],
        ["o/r#247", "failing"],
      ]),
    );
    const lines = first(result)?.pullRequestLines;
    expect(lines?.open.map((l) => [l.number, l.status])).toEqual([
      [247, "failing"],
      [246, "ready"],
    ]);
  });

  it("Show me and the badge open the newest open pull request, and the row has one Thread link", () => {
    const result = build([working(["o/r#246", "o/r#247"])], open("o/r#246", "o/r#247"));
    expect(first(result)?.links.pullRequest?.badge).toBe("PR 247");
    expect(first(result)?.links.pullRequest?.href).toBe("https://github.com/o/r/pull/247");
  });

  it("folds ended pull requests into counts, and keeps the open line's status", () => {
    const facts: Facts = new Map([
      ["o/r#246", { state: "merged" }],
      ["o/r#247", { state: "open" }],
    ]);
    const lines = first(
      build([working(["o/r#246", "o/r#247"])], facts, new Map([["o/r#247", "ready"]])),
    )?.pullRequestLines;
    expect(lines?.open.map((l) => l.number)).toEqual([247]);
    expect(lines?.merged).toBe(1);
  });

  it("makes two open pull requests one ask on her list, counted once", () => {
    const result = build([waitingOn(["o/r#246", "o/r#247"])], open("o/r#246", "o/r#247"));
    const rows = result.groups.flatMap((g) => g.rows);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.lookAt).toBe(2);
    expect(result.groups[0]?.waiting).toBe(1);
    expect(panelCounts(result)).toEqual(panelCounts(build([waitingOn(["o/r#246"])], open("o/r#246"))));
  });

  it("keeps the usual words for one open pull request", () => {
    const result = build(
      [waitingOn(["o/r#246", "o/r#240"])],
      new Map([
        ["o/r#246", { state: "open" }],
        ["o/r#240", { state: "merged" }],
      ]),
    );
    expect(first(result)?.lookAt).toBeUndefined();
  });

  it("says Ready to merge once, only when every open line is ready", () => {
    const facts = open("o/r#246", "o/r#247");
    const both = build(
      [working(["o/r#246", "o/r#247"])],
      facts,
      new Map<string, Status>([
        ["o/r#246", "ready"],
        ["o/r#247", "ready"],
      ]),
    );
    expect(first(both)?.readyToMerge).toBe(true);
    const one = build(
      [working(["o/r#246", "o/r#247"])],
      facts,
      new Map<string, Status>([
        ["o/r#246", "ready"],
        ["o/r#247", "conflicts"],
      ]),
    );
    expect(first(one)?.readyToMerge).toBeUndefined();
  });

  it("keeps the approval line of a row on her list even when every pull request is ready", () => {
    const result = build(
      [waitingOn(["o/r#246", "o/r#247"])],
      open("o/r#246", "o/r#247"),
      new Map<string, Status>([
        ["o/r#246", "ready"],
        ["o/r#247", "ready"],
      ]),
    );
    expect(first(result)?.readyToMerge).toBeUndefined();
    expect(first(result)?.approvalStep).toBeDefined();
    expect(first(result)?.lookAt).toBeUndefined();
  });

  it("still asks her to look at several pull requests when one is not ready", () => {
    const result = build(
      [waitingOn(["o/r#246", "o/r#247"])],
      open("o/r#246", "o/r#247"),
      new Map<string, Status>([
        ["o/r#246", "ready"],
        ["o/r#247", "conflicts"],
      ]),
    );
    expect(first(result)?.lookAt).toBe(2);
  });

  it("does not say Ready to merge when one open line has no reading", () => {
    const result = build(
      [waitingOn(["o/r#246", "o/r#247"])],
      open("o/r#246", "o/r#247"),
      new Map<string, Status>([["o/r#246", "ready"]]),
    );
    expect(first(result)?.readyToMerge).toBeUndefined();
  });

  it("counts a pull request nobody can read as open", () => {
    const result = build([working(["o/r#9"])], new Map());
    expect(first(result)?.pullRequestLines?.open).toHaveLength(1);
  });

  it("settles only when every pull request has ended", () => {
    const merged: Facts = new Map([
      ["o/r#246", { state: "merged" }],
      ["o/r#247", { state: "open" }],
    ]);
    const stays = build([waitingOn(["o/r#246", "o/r#247"])], merged);
    expect(stays.archived).toHaveLength(0);
    const ended: Facts = new Map([
      ["o/r#246", { state: "merged" }],
      ["o/r#247", { state: "merged" }],
    ]);
    expect(build([waitingOn(["o/r#246", "o/r#247"])], ended).archived).toHaveLength(1);
  });

  it("shows the repository only when the row spans repositories", () => {
    const same = first(build([working(["o/r#2", "o/r#1"])], open("o/r#1", "o/r#2")));
    expect(same?.pullRequestLines?.spansRepos).toBe(false);
    const across = first(build([working(["o/r#2", "p/other#1"])], open("o/r#2", "p/other#1")));
    expect(across?.pullRequestLines?.spansRepos).toBe(true);
  });

  it("gives a thread with no feature the same lines", () => {
    const threads: ThreadBoard = {
      lone: [lone({ pullRequest: "o/r#5", pullRequests: ["o/r#6", "o/r#5"] })],
      waiting: [],
    };
    const result = build([], open("o/r#5", "o/r#6"), new Map(), threads);
    expect(first(result)?.pullRequestLines?.open.map((l) => l.number)).toEqual([6, 5]);
  });

  it("looks the same as today for one pull request", () => {
    const result = build(
      [working(["o/r#7"])],
      open("o/r#7"),
      new Map<string, Status>([["o/r#7", "failing"]]),
    );
    expect(first(result)?.health).toBe("failing");
    expect(first(result)?.links.pullRequest?.badge).toBe("PR 7");
    expect(first(result)?.pullRequestLines?.open).toHaveLength(1);
  });
});

describe("the not-read reason on rows (say-when-pr-checks-unread)", () => {
  const build = (unread: ReadonlyMap<string, "not-yet" | "read-failed">, health = new Map()) =>
    buildThreadPanel({
      rows: team,
      features: [feature({ pullRequest: "o/r#7" })],
      threads: NO_THREADS,
      names: {},
      now: NOW,
      pullRequestHealth: health,
      pullRequestUnread: (key) => unread.get(key),
    });

  it("puts the reason on the open line of a pull request with no status", () => {
    const result = build(new Map([["o/r#7", "read-failed"]]));
    const line = result.groups[0]?.rows[0]?.pullRequestLines?.open[0];
    expect(line?.unread).toBe("read-failed");
  });

  it("leaves it off a line that has a status", () => {
    const result = build(new Map([["o/r#7", "not-yet"]]), new Map([["o/r#7", "ready"]]));
    expect(result.groups[0]?.rows[0]?.pullRequestLines?.open[0]?.unread).toBeUndefined();
  });

  it("changes nothing in the counts or the order", () => {
    const quiet = build(new Map());
    const noisy = build(new Map([["o/r#7", "not-yet"]]));
    expect(panelCounts(noisy)).toEqual(panelCounts(quiet));
    expect(noisy.groups.map((g) => g.rows.map((r) => r.state))).toEqual(
      quiet.groups.map((g) => g.rows.map((r) => r.state)),
    );
  });
});

describe("rows between steps clear up when their thread has ended (clear-between-step-rows)", () => {
  const HOUR_MS = 60 * MIN;
  type Reason = "repo-refused" | "checks-refused" | "read-failed" | "not-reading" | "not-yet";
  const between = (lastSeenAt: number, refs: readonly string[] = []): FeatureView => {
    const first = refs[0];
    return withoutHolder(
      feature({
        working: [],
        waitingFor: "review",
        lastSeenAt,
        ...(first !== undefined ? { pullRequest: first } : {}),
        ...(refs.length > 1 ? { pullRequests: refs } : {}),
        steps: [
          {
            stage: "build",
            seen: true,
            teammate: "builder",
            working: false,
            ...(first !== undefined ? { pullRequest: first } : {}),
          },
        ],
      }),
    );
  };
  const run = (
    f: FeatureView,
    opts: {
      rows?: AgentRow[];
      unread?: Record<string, Reason>;
      facts?: Record<string, "open" | "merged" | "closed">;
      health?: Record<string, "ready" | "failing">;
    } = {},
  ) =>
    buildThreadPanel({
      rows: opts.rows ?? team,
      features: [f],
      threads: NO_THREADS,
      names: {},
      now: NOW,
      pullRequestFacts: new Map(
        Object.entries(opts.facts ?? {}).map(([k, state]) => [k, { state, at: NOW - 6 * HOUR_MS }]),
      ),
      pullRequestHealth: new Map(Object.entries(opts.health ?? {})),
      pullRequestUnread: (key) => new Map(Object.entries(opts.unread ?? {})).get(key),
    });

  it("counts quiet time from the row's own news, not from another thread of the same teammate", () => {
    const busy = changed("builder", { lastHeardAt: NOW - MIN });
    expect(run(between(NOW - 5 * HOUR_MS), { rows: busy }).archived[0]).toMatchObject({
      reason: "quiet",
      after: 4 * HOUR_MS,
    });
    expect(run(between(NOW - (4 * HOUR_MS - MIN)), { rows: busy }).archived).toHaveLength(0);
  });

  it("brings the row home when its own thread speaks", () => {
    const busy = changed("builder", { lastHeardAt: NOW - MIN });
    expect(run(between(NOW - MIN), { rows: busy }).archived).toHaveLength(0);
  });

  it("leaves and stays gone once every pull request merged, whatever the shared teammate says later", () => {
    const busy = changed("builder", { lastHeardAt: NOW - MIN });
    const f = between(NOW - 7 * HOUR_MS, ["o/r#9", "o/r#10"]);
    const result = run(f, { rows: busy, facts: { "o/r#9": "merged", "o/r#10": "merged" } });
    expect(result.groups).toHaveLength(0);
    expect(result.archived[0]).toMatchObject({ reason: "merged" });
  });

  describe("a pull request the office cannot read", () => {
    for (const reason of ["repo-refused", "checks-refused", "read-failed", "not-reading"] as const) {
      it(`archives at 4 hours when the reason is ${reason}`, () => {
        const unread = { "o/r#9": reason };
        expect(run(between(NOW - 4 * HOUR_MS, ["o/r#9"]), { unread }).archived[0]).toMatchObject({
          reason: "quiet",
          after: 4 * HOUR_MS,
        });
        expect(run(between(NOW - (4 * HOUR_MS - MIN), ["o/r#9"]), { unread }).archived).toHaveLength(0);
      });
    }

    it("keeps a row whose pull request is only not read yet", () => {
      const f = between(NOW - 8 * HOUR_MS, ["o/r#9"]);
      expect(run(f, { unread: { "o/r#9": "not-yet" } }).archived).toHaveLength(0);
    });

    it("keeps a row whose pull request is open and read", () => {
      const f = between(NOW - 8 * HOUR_MS, ["o/r#9"]);
      expect(run(f, { health: { "o/r#9": "ready" } }).archived).toHaveLength(0);
    });

    it("says the pull request merged when an unreadable one then merges", () => {
      const f = between(NOW - 8 * HOUR_MS, ["o/r#9"]);
      const result = run(f, { unread: { "o/r#9": "read-failed" }, facts: { "o/r#9": "merged" } });
      expect(result.archived[0]).toMatchObject({ reason: "merged" });
    });

    it("keeps the row while any one of its pull requests is read", () => {
      const f = between(NOW - 8 * HOUR_MS, ["o/r#9", "o/r#10"]);
      const unread = { "o/r#9": "read-failed" as const };
      expect(run(f, { unread, health: { "o/r#10": "ready" } }).archived).toHaveLength(0);
      const both = { ...unread, "o/r#10": "repo-refused" as const };
      expect(run(f, { unread: both }).archived[0]).toMatchObject({ reason: "quiet" });
    });
  });
});

describe("a quiet work row counts only its own news (clear-quiet-leftover-rows)", () => {
  const quietWork = (minutesAgo: number, over: Partial<FeatureView> = {}): FeatureView =>
    feature({
      sessionId: "qa-1",
      working: [],
      lastSeenAt: NOW - minutesAgo * MIN,
      ...over,
    });
  const run = (f: FeatureView, rows: AgentRow[] = changed("builder", { lastHeardAt: NOW - MIN })) =>
    buildThreadPanel({
      rows,
      features: [f],
      threads: NO_THREADS,
      names: {},
      now: NOW,
      pullRequestFacts: new Map(),
    });

  it("archives it at 45 minutes although a teammate's other thread spoke a minute ago", () => {
    expect(run(quietWork(5 * 60)).archived[0]).toMatchObject({ reason: "quiet", after: 45 * MIN });
  });

  it("keeps it at home at 30 minutes", () => {
    expect(run(quietWork(30)).archived).toHaveLength(0);
  });

  it("leaves a row with notes of its own unchanged: its own news is what counts", () => {
    const own = quietWork(5 * 60, { live: { state: "replied", lastEventAt: NOW - 5 * 60 * MIN } });
    expect(run(own).archived[0]).toMatchObject({ reason: "quiet", after: 2 * MIN });
    const fresh = quietWork(5 * 60, { live: { state: "replied", lastEventAt: NOW - 1 * MIN } });
    expect(run(fresh).archived).toHaveLength(0);
  });

  it("brings the archived row back when its own thread speaks again", () => {
    expect(run(quietWork(5 * 60)).archived).toHaveLength(1);
    expect(run(quietWork(1)).archived).toHaveLength(0);
  });
});

describe("a work row shows its thread's title (clear-quiet-leftover-rows)", () => {
  it("shows the title the office knows", () => {
    const [row] =
      panel({ features: [feature({ title: "Quick fix: Shellcheck errors" })] }).groups[0]?.rows ?? [];
    expect(row?.title).toBe("Quick fix: Shellcheck errors");
  });

  it("falls back to the readable label with no warning when no title is known", () => {
    const [row] = panel({ features: [feature()] }).groups[0]?.rows ?? [];
    expect(row?.title).toBe("Role seating");
    expect(row?.titleMissing).toBeUndefined();
  });
});

describe("the no project name warning (report-project-name-for-every-thread)", () => {
  const rowOf = (over: Partial<LoneRow>, names: Record<string, string> = {}) =>
    panel({ threads: { lone: [lone({ project: "unknown", ...over })], waiting: [] }, names }).groups[0]
      ?.rows[0];

  it("says Needs fixing: no project name when only the project is missing", () => {
    const row = rowOf({ title: "Builder: Fix export" });
    expect(row).toMatchObject({ projectMissing: true, fixWords: "Needs fixing: no project name" });
    expect(row?.title).toBe("Builder: Fix export");
  });

  it("shares one line for every combination of missing parts", () => {
    expect(rowOf({ title: "x", roleMissing: true })?.fixWords).toBe(
      "Needs fixing: no role and no project name",
    );
    expect(rowOf({})?.title).toBe("Needs fixing: no title and no project name");
    expect(rowOf({ roleMissing: true })?.title).toBe("Needs fixing: no title, no role and no project name");
  });

  it("keeps the older wording when the project is known", () => {
    const known = (over: Partial<LoneRow>) =>
      panel({ threads: { lone: [lone(over)], waiting: [] } }).groups[0]?.rows[0];
    expect(known({ roleMissing: true })?.title).toBe("Needs fixing: no title and no role");
    expect(known({ title: "x", roleMissing: true })?.fixWords).toBe("Needs fixing: no role");
    expect(known({ title: "x" })).not.toHaveProperty("projectMissing");
    expect(known({ title: "x" })).not.toHaveProperty("fixWords");
  });

  it("is not counted as Needs you and adds no ask", () => {
    const withWarning = panel({
      threads: { lone: [lone({ project: "unknown", title: "x" })], waiting: [] },
    });
    const without = panel({ threads: { lone: [lone({ title: "x" })], waiting: [] } });
    expect(panelCounts(withWarning)).toEqual(panelCounts(without));
    expect(waitingIn(withWarning.groups)).toBe(0);
    expect(withWarning.groups[0]?.rows[0]?.state).toBe(without.groups[0]?.rows[0]?.state);
  });

  it("clears at once when the owner names the project", () => {
    const row = rowOf({ title: "x" }, { unknown: "Taxes" });
    expect(row).not.toHaveProperty("projectMissing");
    expect(row).not.toHaveProperty("fixWords");
  });

  it("shows on a thread in line too", () => {
    const [row] =
      panel({
        threads: {
          lone: [],
          waiting: [
            {
              sessionId: "w1",
              project: "unknown",
              skill: "generalist",
              since: NOW - MIN,
              sessionName: "Builder: Fix",
            },
          ],
        },
      }).groups[0]?.rows ?? [];
    expect(row).toMatchObject({ projectMissing: true });
  });
});

describe("the agent line of a row (shared-agent-library)", () => {
  const live = (agent?: { name: string; version: number }) => ({
    state: "thinking" as const,
    lastEventAt: NOW,
    ...(agent === undefined ? {} : { agent }),
  });
  const lineOf = (
    row: LoneRow,
    agentVersions?: Record<string, number>,
  ): { words: string; newer?: string } | undefined =>
    panel({
      threads: { lone: [row], waiting: [] },
      ...(agentVersions === undefined ? {} : { agentVersions }),
    }).groups[0]?.rows[0]?.agentLine;

  it("says which agent and version a thread reported, as a report", () => {
    expect(lineOf(lone({ live: live({ name: "iOS builder", version: 3 }) }))).toEqual({
      words: "Agent: iOS builder · reported v3",
      name: "iOS builder",
      version: 3,
    });
  });

  it("adds a quiet note when the library has a newer version, matching the name in any capitals", () => {
    expect(lineOf(lone({ live: live({ name: "iOS builder", version: 3 }) }), { "ios builder": 5 })).toEqual({
      words: "Agent: iOS builder · reported v3",
      name: "iOS builder",
      version: 3,
      newer: "v5 is newer",
    });
  });

  it("says nothing extra when the thread ran the current or a later version, or the library does not know it", () => {
    const row = lone({ live: live({ name: "iOS builder", version: 5 }) });
    expect(lineOf(row, { "ios builder": 5 })).toEqual({
      words: "Agent: iOS builder · reported v5",
      name: "iOS builder",
      version: 5,
    });
    expect(lineOf(row, { "ios builder": 4 })).toEqual({
      words: "Agent: iOS builder · reported v5",
      name: "iOS builder",
      version: 5,
    });
    expect(lineOf(row, { other: 9 })).toEqual({
      words: "Agent: iOS builder · reported v5",
      name: "iOS builder",
      version: 5,
    });
  });

  it("shows nothing when no agent was reported", () => {
    expect(lineOf(lone({ live: live() }))).toBeUndefined();
  });

  it("is also on a feature's row, from the holder's thread", () => {
    const withAgent = feature({ live: live({ name: "iOS builder", version: 3 }) });
    const row = panel({ features: [withAgent] }).groups[0]?.rows[0];
    expect(row?.agentLine?.words).toBe("Agent: iOS builder · reported v3");
  });

  it("is never an ask and never changes what needs you", () => {
    const quiet = panel({
      threads: { lone: [lone({ live: live({ name: "iOS builder", version: 3 }) })], waiting: [] },
      agentVersions: { "ios builder": 5 },
    });
    expect(quiet.groups[0]?.rows[0]?.ask).toBeUndefined();
    expect(panelCounts(quiet)).toEqual(
      panelCounts(panel({ threads: { lone: [lone({ live: live() })], waiting: [] } })),
    );
  });
});

describe("a project shown under another (spec: match-project-name-and-titles)", () => {
  const two = (): FeatureView[] => [
    feature({ project: "next-game", name: "first" }),
    feature({ project: "ng-cli", name: "second" }),
  ];

  it("makes one group, one name and one count out of two projects", () => {
    const { groups } = panel({ features: two(), aliases: { "ng-cli": "next-game" } });

    expect(groups.map((g) => [g.project, g.name, g.rows.length])).toEqual([["next-game", "next-game", 2]]);
  });

  it("keeps them apart without the choice, and again after it is undone", () => {
    expect(panel({ features: two() }).groups.map((g) => g.project)).toEqual(["next-game", "ng-cli"]);
    expect(panel({ features: two(), aliases: {} }).groups).toHaveLength(2);
  });

  it("shows the group under the name the owner gave the target", () => {
    const { groups } = panel({
      features: two(),
      aliases: { "ng-cli": "next-game" },
      names: { "next-game": "Next game" },
    });

    expect(groups.map((g) => g.name)).toEqual(["Next game"]);
  });

  it("finds both through the filter, by the target or by the project that was shown under it", () => {
    const aliases = { "ng-cli": "next-game" };
    const { groups } = panel({ features: two(), aliases });

    expect(visibleGroups(groups, ["next-game"], aliases)).toHaveLength(1);
    expect(visibleGroups(groups, ["ng-cli"], aliases)).toHaveLength(1);
    expect(visibleGroups(groups, ["ng-cli"])).toHaveLength(0);
  });
});

describe("a stand-in title from the role (spec: match-project-name-and-titles)", () => {
  const reviewerRow = (over: Partial<LoneRow> = {}) =>
    panel({ threads: { lone: [lone({ teammate: "reviewer", ...over })], waiting: [] } }).groups[0]?.rows[0];

  it("shows the role in place of 'no title', and keeps the quiet Needs fixing line", () => {
    const row = reviewerRow();
    expect(row).toMatchObject({
      title: "Reviewer",
      titleMissing: true,
      standIn: true,
      fixWords: "Needs fixing: no title",
    });
  });

  it("names the other missing parts on the same quiet line", () => {
    expect(reviewerRow({ project: "unknown" })).toMatchObject({
      title: "Reviewer",
      fixWords: "Needs fixing: no title and no project name",
    });
  });

  it("lets a real title always win, with no stand-in", () => {
    const row = reviewerRow({ title: "Review pr 401" });
    expect(row?.title).toBe("Review pr 401");
    expect(row).not.toHaveProperty("standIn");
    expect(row).not.toHaveProperty("fixWords");
  });

  it("shows no stand-in when the role is not chosen, or is only Generalist (it says nothing)", () => {
    expect(reviewerRow({ roleMissing: true })?.title).toBe("Needs fixing: no title and no role");
    const generalist = panel({ threads: { lone: [lone()], waiting: [] } }).groups[0]?.rows[0];
    expect(generalist?.title).toBe("Needs fixing: no title");
    expect(generalist).not.toHaveProperty("standIn");
  });

  it("does the same for a thread waiting in line, from its role", () => {
    const line = panel({
      threads: {
        lone: [],
        waiting: [{ sessionId: "w1", project: "parks-and-recs", skill: "reviewer", since: NOW - MIN }],
      },
    }).groups[0]?.rows[0];
    expect(line).toMatchObject({ title: "Reviewer", standIn: true, fixWords: "Needs fixing: no title" });
  });
});

describe("standInTitle", () => {
  it("builds '<Role>: <feature in words>', or the role alone", () => {
    expect(standInTitle("Reviewer", "review-pr-401")).toBe("Reviewer: review pr 401");
    expect(standInTitle("Reviewer", undefined)).toBe("Reviewer");
    expect(standInTitle("Reviewer", "none")).toBe("Reviewer");
    expect(standInTitle("QA tester", "release_notes")).toBe("QA tester: release notes");
  });

  it("has nothing for a missing role or a Generalist", () => {
    expect(standInTitle(undefined, "review-pr-401")).toBeUndefined();
    expect(standInTitle("Generalist", "x")).toBeUndefined();
  });
});

describe("opted-in sanitized topic title fallback", () => {
  it("prefers explicit title over topic, falls back to topic when title is absent, and keeps Needs fixing when both are absent", () => {
    const withBoth = panel({
      threads: { lone: [lone({ title: "Explicit title", topic: "Fallback topic" })], waiting: [] },
    }).groups[0]?.rows[0];
    expect(withBoth?.title).toBe("Explicit title");
    expect(withBoth?.titleMissing).toBeUndefined();

    const topicOnly = panel({
      threads: { lone: [lone({ topic: "Ship hire cards" })], waiting: [] },
    }).groups[0]?.rows[0];
    expect(topicOnly?.title).toBe("Ship hire cards");
    expect(topicOnly?.titleMissing).toBeUndefined();
    expect(topicOnly?.fixWords).toBeUndefined();

    const neither = panel({
      threads: { lone: [lone({ roleMissing: true })], waiting: [] },
    }).groups[0]?.rows[0];
    expect(neither?.title).toBe("Needs fixing: no title and no role");
    expect(neither?.titleMissing).toBe(true);
  });

  it("prefers firstTopic over a newer mutable topic when falling back for the thread title", () => {
    const multiTurn = panel({
      threads: {
        lone: [lone({ firstTopic: "Fix login button", topic: "WOW thanks!" })],
        waiting: [],
      },
    }).groups[0]?.rows[0];
    expect(multiTurn?.title).toBe("Fix login button");
    expect(multiTurn?.titleMissing).toBeUndefined();
    expect(multiTurn?.fixWords).toBeUndefined();

    const withExplicitTitle = panel({
      threads: {
        lone: [lone({ title: "Explicit title", firstTopic: "Fix login button", topic: "WOW thanks!" })],
        waiting: [],
      },
    }).groups[0]?.rows[0];
    expect(withExplicitTitle?.title).toBe("Explicit title");
    expect(withExplicitTitle?.titleMissing).toBeUndefined();
  });

  it("renders a delegating coordinator with no explicit title/role and opted-in topic cleanly", () => {
    const coordinator = panel({
      threads: { lone: [lone({ topic: "Coordinate PR 567" })], waiting: [] },
    }).groups[0]?.rows[0];
    expect(coordinator?.title).toBe("Coordinate PR 567");
    expect(coordinator?.titleMissing).toBeUndefined();
    expect(coordinator?.roleMissing).toBeUndefined();
    expect(coordinator?.fixWords).toBeUndefined();
  });

  it("shows Coordinator stand-in without a no-title warning when delegated is true and no title, feature, or topic exists", () => {
    const coordinator = panel({
      threads: { lone: [lone({ delegated: true })], waiting: [] },
    }).groups[0]?.rows[0];
    expect(coordinator).toMatchObject({ title: "Coordinator", standIn: true });
    expect(coordinator?.titleMissing).toBeUndefined();
    expect(coordinator?.fixWords).toBeUndefined();

    const unknownProject = panel({
      threads: { lone: [lone({ delegated: true, project: "unknown" })], waiting: [] },
    }).groups[0]?.rows[0];
    expect(unknownProject).toMatchObject({
      title: "Coordinator",
      standIn: true,
      projectMissing: true,
      fixWords: "Needs fixing: no project name",
    });
    expect(unknownProject?.titleMissing).toBeUndefined();
  });

  it("keeps explicit title, feature, and firstTopic higher priority than the Coordinator stand-in when delegated is true", () => {
    const withTitle = panel({
      threads: {
        lone: [lone({ delegated: true, title: "Ship release", firstTopic: "Fix login" })],
        waiting: [],
      },
    }).groups[0]?.rows[0];
    expect(withTitle?.title).toBe("Ship release");
    expect(withTitle?.standIn).toBeUndefined();
    expect(withTitle?.titleMissing).toBeUndefined();

    const withFirstTopic = panel({
      threads: { lone: [lone({ delegated: true, firstTopic: "Coordinate PR 600" })], waiting: [] },
    }).groups[0]?.rows[0];
    expect(withFirstTopic?.title).toBe("Coordinate PR 600");
    expect(withFirstTopic?.standIn).toBeUndefined();
    expect(withFirstTopic?.titleMissing).toBeUndefined();

    const withFeature = titleAndFixing(
      undefined,
      false,
      "parks-and-recs",
      {},
      "Generalist",
      "hire-cards",
      undefined,
      true,
    );
    expect(withFeature).toEqual({ title: "Hire cards" });

    const bareRoleNoTopic = panel({
      threads: { lone: [lone({ delegated: true, title: "Generalist" })], waiting: [] },
    }).groups[0]?.rows[0];
    expect(bareRoleNoTopic).toMatchObject({ title: "Coordinator", standIn: true });
    expect(bareRoleNoTopic?.titleMissing).toBeUndefined();
    expect(bareRoleNoTopic?.fixWords).toBeUndefined();
  });
});

describe("descriptive thread titles for bare role labels", () => {
  it("falls back to firstTopic when a lone thread title is only a bare role label", () => {
    for (const bareRole of [
      "Builder",
      "builder",
      "Reviewer",
      "QA tester",
      "Spec writer",
      "UX designer",
      "Release keeper",
      "Quick fix",
      "Generalist",
      "Extra Generalist",
      "Coordinator",
    ]) {
      const [row] =
        panel({
          threads: {
            lone: [
              lone({
                title: bareRole,
                firstTopic: "Auth token refresh fix",
                topic: "thanks!",
                teammate: "builder",
              }),
            ],
            waiting: [],
          },
        }).groups[0]?.rows ?? [];
      expect(row?.title, `bare role "${bareRole}"`).toBe("Auth token refresh fix");
      expect(row?.titleMissing).toBeUndefined();
      expect(row?.standIn).toBeUndefined();
      expect(row?.fixWords).toBeUndefined();
    }
  });

  it("prefers a formatted feature over bare role label and raw firstTopic when titleAndFixing receives a feature", () => {
    const resolved = titleAndFixing(
      "Builder",
      false,
      "parks-and-recs",
      {},
      "Builder",
      "auth-token-fix",
      "hey can you help with this?",
    );
    expect(resolved).toEqual({ title: "Auth token fix" });

    const [waitingRow] =
      panel({
        threads: {
          lone: [],
          waiting: [
            {
              sessionId: "w-bare",
              project: "parks-and-recs",
              skill: "reviewer",
              since: NOW - MIN,
              sessionName: "Reviewer",
            },
          ],
        },
      }).groups[0]?.rows ?? [];
    expect(waitingRow?.title).toBe("Reviewer");
    expect(waitingRow?.standIn).toBe(true);
    expect(waitingRow?.fixWords).toBeUndefined();
  });

  it("identifies bare role labels case-insensitively and ignores descriptive titles", () => {
    expect(isBareRoleLabel("Builder")).toBe(true);
    expect(isBareRoleLabel("  extra   generalist ")).toBe(true);
    expect(isBareRoleLabel("QA-tester")).toBe(true);
    expect(isBareRoleLabel("Auth Token Fix")).toBe(false);
    expect(isBareRoleLabel("PR #42 Review")).toBe(false);
    expect(isBareRoleLabel(undefined)).toBe(false);
  });

  it("keeps a descriptive task title as the headline even when topic exists", () => {
    const [row] =
      panel({
        threads: {
          lone: [
            lone({
              title: "PR #42 Review",
              firstTopic: "hey can you check this?",
              teammate: "reviewer",
            }),
          ],
          waiting: [],
        },
      }).groups[0]?.rows ?? [];
    expect(row?.title).toBe("PR #42 Review");
    expect(row?.standIn).toBeUndefined();
    expect(row?.titleMissing).toBeUndefined();
    expect(row?.fixWords).toBeUndefined();
  });

  it("falls back to the role stand-in without a duplicate no-title warning when bare role has no topic", () => {
    const [row] =
      panel({
        threads: {
          lone: [lone({ title: "Builder", teammate: "builder" })],
          waiting: [],
        },
      }).groups[0]?.rows ?? [];
    expect(row?.title).toBe("Builder");
    expect(row?.standIn).toBe(true);
    expect(row?.titleMissing).toBeUndefined();
    expect(row?.fixWords).toBeUndefined();
  });
});

describe("keeping threads with an open pull request visible", () => {
  it("keeps an answered agent row visible when any of its pullRequests is open", () => {
    const result = buildThreadPanel({
      rows: changed("builder", {
        state: "replied",
        lastHeardAt: NOW - 120 * MIN,
        since: NOW - 120 * MIN,
        pullRequest: "o/r#11",
        pullRequests: ["o/r#11", "o/r#10"],
      }),
      features: [],
      threads: NO_THREADS,
      names: {},
      now: NOW,
      pullRequestFacts: new Map([
        ["o/r#11", { state: "merged", at: NOW - 60 * MIN }],
        ["o/r#10", { state: "open" }],
      ]),
    });

    expect(result.groups.flatMap((g) => g.rows).some((r) => r.key === "agent:builder")).toBe(true);
    expect(result.archived.some((a) => a.row.key === "agent:builder")).toBe(false);
  });

  it("keeps a feature row visible while a PR linked from one of its steps is open", () => {
    const result = buildThreadPanel({
      rows: team,
      features: [
        feature({
          name: "hire-cards",
          waiting: "review",
          working: [],
          lastSeenAt: NOW - 48 * 60 * MIN,
          pullRequests: ["o/r#567"],
        }),
      ],
      threads: NO_THREADS,
      names: {},
      now: NOW,
      pullRequestFacts: new Map([["o/r#567", { state: "open" }]]),
    });

    expect(
      result.groups.flatMap((g) => g.rows).some((r) => r.key === "feature:parks-and-recs/hire-cards"),
    ).toBe(true);
    expect(result.archived.some((a) => a.row.key === "feature:parks-and-recs/hire-cards")).toBe(false);
  });
});
