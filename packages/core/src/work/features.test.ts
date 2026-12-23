import { describe, expect, it } from "vitest";
import type { AgentEvent, EventType, WorkKind } from "../events/index.ts";
import type { Clock, Roster, RosterAgent } from "../state/index.ts";
import { deriveFeatures, type FeatureApproval } from "./features.ts";
import type { PullRequestRecord } from "./pull-requests.ts";
import type { PublishRecord } from "./release-publish.ts";

const T0 = Date.parse("2026-12-07T10:00:00-07:00");
const MINUTE = 60_000;
const clock = (ms: number): Clock => ({ now: () => new Date(ms) });

const team: RosterAgent[] = [
  { id: "generalist", scheduled: false, kind: "main-session" },
  { id: "spec-writer", scheduled: false, kind: "claude-code-subagent" },
  { id: "builder", scheduled: false, kind: "claude-code-subagent" },
  { id: "reviewer", scheduled: false, kind: "claude-code-subagent" },
  { id: "release-keeper", scheduled: false, kind: "claude-code-subagent" },
];
const roster: Roster = { agents: () => team };

let counter = 0;
function note(sessionId: string, type: EventType, at: number, extra: Partial<AgentEvent> = {}): AgentEvent {
  counter += 1;
  return {
    eventId: `evt-${String(counter)}`,
    agentId: "generalist",
    sessionId,
    project: "parks-and-recs",
    type,
    occurredAt: new Date(at).toISOString(),
    source: "claude_code_hook",
    ...extra,
  };
}

/** A thread that works on a feature's branch for a while, then ends. */
function thread(sessionId: string, workKind: WorkKind, feature: string, start: number, extra = {}) {
  return [
    note(sessionId, "session_started", start, { workKind, feature, ...extra }),
    note(sessionId, "prompt_received", start + 1_000, { workKind, feature, ...extra }),
    note(sessionId, "session_finished", start + 5 * MINUTE, { workKind, feature, ...extra }),
  ];
}

const board = (
  events: AgentEvent[],
  now: number,
  approvals: FeatureApproval[] = [],
  names: ReadonlyMap<string, string> = new Map(),
) => deriveFeatures(events, clock(now), roster, approvals, names);

describe("features from the notes", () => {
  it("names a feature after the branch topic and shows who works on it", () => {
    const events = [
      note("a", "session_started", T0, {
        workKind: "feat",
        feature: "show-questions",
        sessionName: "Builder: show questions",
      }),
      note("a", "prompt_received", T0 + 1_000, { workKind: "feat", feature: "show-questions" }),
    ];
    const [feature] = board(events, T0 + 2_000);
    expect(feature).toMatchObject({
      project: "parks-and-recs",
      name: "show-questions",
      stage: "build",
      working: ["builder"],
    });
  });

  it("treats a spec branch and a feat branch with one topic as one feature at different stages", () => {
    const events = [
      ...thread("a", "spec", "show-questions", T0),
      ...thread("b", "feat", "show-questions", T0 + 60 * MINUTE),
    ];
    const features = board(events, T0 + 120 * MINUTE);
    expect(features).toHaveLength(1);
    expect(features[0]?.stage).toBe("build");
    expect(features[0]?.steps.map((s) => s.seen)).toEqual([true, true, false, false, false]);
  });

  it("keeps two projects' features with the same topic apart", () => {
    const events = [
      ...thread("a", "feat", "login", T0),
      ...thread("b", "feat", "login", T0, { project: "mobile-app" }),
    ];
    expect(board(events, T0 + 10 * MINUTE).map((f) => f.project)).toEqual(["mobile-app", "parks-and-recs"]);
  });

  it("puts each kind of branch in its stage", () => {
    const stageOf = (kind: WorkKind) => board(thread("s", kind, "x", T0), T0 + 40 * MINUTE)[0]?.stage;
    expect(["spec", "docs"].map((k) => stageOf(k as WorkKind))).toEqual(["spec", "spec"]);
    expect(["feat", "fix", "refactor", "perf", "test"].map((k) => stageOf(k as WorkKind))).toEqual(
      Array<string>(5).fill("build"),
    );
    expect(["release", "ci", "chore", "build"].map((k) => stageOf(k as WorkKind))).toEqual(
      Array<string>(4).fill("ship"),
    );
  });

  it("shows Review when a thread on the feature hands work to the reviewer", () => {
    const events = [
      note("a", "session_started", T0, { workKind: "feat", feature: "x" }),
      note("a", "subagent_started", T0 + 10 * MINUTE, { workKind: "feat", feature: "x", helper: "reviewer" }),
    ];
    const [feature] = board(events, T0 + 11 * MINUTE);
    expect(feature?.stage).toBe("review");
    expect(feature?.working).toContain("reviewer");
  });

  it("stays in Review after the reviewer finishes and the thread carries on", () => {
    const events = [
      note("a", "session_started", T0, { workKind: "feat", feature: "x" }),
      note("a", "subagent_started", T0 + 10 * MINUTE, { workKind: "feat", feature: "x", helper: "reviewer" }),
      note("a", "subagent_finished", T0 + 12 * MINUTE, {
        workKind: "feat",
        feature: "x",
        helper: "reviewer",
      }),
      note("a", "reply_ready", T0 + 13 * MINUTE, { workKind: "feat", feature: "x" }),
    ];
    expect(board(events, T0 + 14 * MINUTE)[0]?.stage).toBe("review");
  });

  it("shows no feature for a thread with no branch topic", () => {
    expect(board([note("a", "prompt_received", T0)], T0 + 1_000)).toEqual([]);
  });

  it("lets the owner name a thread that has no topic, with no stage seen", () => {
    const events = [note("mail", "prompt_received", T0)];
    const [feature] = board(events, T0 + 1_000, [], new Map([["mail", "inbox-zero"]]));
    expect(feature).toMatchObject({ name: "inbox-zero", working: ["generalist"] });
    expect(feature?.steps.every((s) => !s.seen)).toBe(true);
    expect(feature?.stage).toBeUndefined();
  });

  it("gives the same board whatever order the notes arrive in", () => {
    const events = [...thread("a", "spec", "x", T0), ...thread("b", "feat", "x", T0 + 60 * MINUTE)];
    expect(board([...events].reverse(), T0 + 120 * MINUTE)).toEqual(board(events, T0 + 120 * MINUTE));
  });
});

describe("the owner's approval moves a feature on", () => {
  const finishedSpec = thread("a", "spec", "x", T0);
  const later = T0 + 40 * MINUTE;

  it("waits for approval once the spec work is finished", () => {
    expect(board(finishedSpec, later)[0]).toMatchObject({ stage: "spec", waiting: "spec" });
  });

  it("does not ask while the spec work is still going", () => {
    const events = [note("a", "prompt_received", T0, { workKind: "spec", feature: "x" })];
    expect(board(events, T0 + 2_000)[0]?.waiting).toBeUndefined();
  });

  it("is ready for Build once the owner approves the proposal", () => {
    const approvals = [{ project: "parks-and-recs", feature: "x", stage: "spec" as const, at: later }];
    const [feature] = board(finishedSpec, later, approvals);
    expect(feature?.waiting).toBeUndefined();
    expect(feature?.readyFor).toBe("build");
  });

  it("stays ready for Build even when every teammate is busy", () => {
    const busy = ["p", "q", "r", "s"].map((id) => note(id, "prompt_received", later - 1_000));
    const approvals = [{ project: "parks-and-recs", feature: "x", stage: "spec" as const, at: later }];
    expect(board([...finishedSpec, ...busy], later, approvals)[0]?.readyFor).toBe("build");
  });

  it("is no longer ready once the build thread starts", () => {
    const approvals = [{ project: "parks-and-recs", feature: "x", stage: "spec" as const, at: later }];
    const events = [
      ...finishedSpec,
      note("b", "prompt_received", later + MINUTE, { workKind: "feat", feature: "x" }),
    ];
    const [feature] = board(events, later + 2 * MINUTE, approvals);
    expect(feature).toMatchObject({ stage: "build" });
    expect(feature?.readyFor).toBeUndefined();
  });

  it("asks again when the stage's work comes back after an approval", () => {
    const approvals = [
      { project: "parks-and-recs", feature: "x", stage: "spec" as const, at: T0 + 10 * MINUTE },
    ];
    const events = [...finishedSpec, ...thread("c", "spec", "x", T0 + 60 * MINUTE)];
    expect(board(events, T0 + 120 * MINUTE, approvals)[0]).toMatchObject({ waiting: "spec" });
  });

  it("ends at Ship with nothing left to approve", () => {
    const [feature] = board(thread("a", "release", "x", T0), later);
    expect(feature?.stage).toBe("ship");
    expect(feature?.waiting).toBeUndefined();
    expect(feature?.readyFor).toBeUndefined();
  });
});

describe("a feature row carries its own thread's facts", () => {
  it("keeps two features of one teammate apart by session", () => {
    const events = [
      note("sess-a", "session_started", T0, { agentId: "builder", workKind: "feat", feature: "alpha" }),
      note("sess-a", "tool_started", T0 + 1000, {
        agentId: "builder",
        workKind: "feat",
        feature: "alpha",
        tool: "Bash",
      }),
      note("sess-b", "session_started", T0 + 2000, {
        agentId: "builder",
        workKind: "feat",
        feature: "beta",
      }),
      note("sess-b", "tool_started", T0 + 3000, {
        agentId: "builder",
        workKind: "feat",
        feature: "beta",
        tool: "Edit",
      }),
    ];
    const [alpha, beta] = board(events, T0 + MINUTE);
    expect(alpha).toMatchObject({ name: "alpha", sessionId: "sess-a", live: { tool: "Bash" } });
    expect(beta).toMatchObject({ name: "beta", sessionId: "sess-b", live: { tool: "Edit" } });
  });
});

describe("a published release finishes the Ship step (finish-release-row-when-published)", () => {
  const rosa = (sessionId = "rosa", start = T0) => [
    note(sessionId, "session_started", start, {
      workKind: "release",
      feature: "next-release",
      agentId: "release-keeper",
    }),
    note(sessionId, "prompt_received", start + 1_000, {
      workKind: "release",
      feature: "next-release",
      agentId: "release-keeper",
    }),
    note(sessionId, "session_finished", start + 5 * MINUTE, {
      workKind: "release",
      feature: "next-release",
      agentId: "release-keeper",
    }),
  ];
  const published: PublishRecord = {
    repo: "lcnunes09/parks-and-recs",
    version: "v0.17.0",
    at: T0 + 10 * MINUTE,
  };
  const now = T0 + 30 * MINUTE;
  const view = (events: AgentEvent[], publishes = [published]) =>
    deriveFeatures(events, clock(now), roster, [], new Map(), new Set(), publishes);

  it("the real case: Rosa's Next release row with v0.17.0 published once", () => {
    const [feature] = view(rosa());
    expect(feature?.stage).toBe("ship");
    expect(feature?.published).toEqual({ version: "v0.17.0", at: published.at });
    expect(feature?.steps.find((s) => s.stage === "ship")?.done).toBe(true);
    expect(feature?.waiting).toBeUndefined();
    expect(feature?.readyFor).toBeUndefined();
  });

  it("a row with no publish is unchanged", () => {
    const [feature] = view(rosa(), []);
    expect(feature?.published).toBeUndefined();
    expect(feature?.steps.find((s) => s.stage === "ship")?.done).toBeUndefined();
  });

  it("the publish of another project does not finish it", () => {
    const [feature] = view(rosa(), [{ ...published, repo: "me/other" }]);
    expect(feature?.published).toBeUndefined();
  });

  it("two Ship rows and a publish with no asker: neither finishes", () => {
    const events = [...rosa("one"), ...rosa("two").map((e) => ({ ...e, feature: "other-release" }))];
    const features = view(events);
    expect(features.map((f) => f.published)).toEqual([undefined, undefined]);
  });

  it("the publish names its thread, so only that row finishes", () => {
    const events = [...rosa("one"), ...rosa("two").map((e) => ({ ...e, feature: "other-release" }))];
    const features = view(events, [{ ...published, thread: "two" }]);
    expect(features.map((f) => [f.name, f.published?.version])).toEqual([
      ["next-release", undefined],
      ["other-release", "v0.17.0"],
    ]);
  });

  it("a row that is not at the Ship step is never finished by a publish", () => {
    const [feature] = view(thread("b", "feat", "next-release", T0));
    expect(feature?.published).toBeUndefined();
  });
});

describe("a pull request found by the thread's branch only shows and archives (never approves)", () => {
  const BRANCH = "feat/show-it";
  const onBranch = (state: PullRequestRecord["state"]): PullRequestRecord => ({
    repo: "me/lib",
    number: 402,
    branch: BRANCH,
    state,
  });
  // A finished Build step whose notes never named a pull request.
  const finished = (records: PullRequestRecord[], merged: ReadonlySet<string> = new Set()) => {
    const events = [
      note("b1", "session_started", T0, {
        agentId: "builder",
        workKind: "feat",
        feature: "show-it",
        branch: BRANCH,
      }),
      note("b1", "session_finished", T0 + 5 * MINUTE, {
        agentId: "builder",
        workKind: "feat",
        feature: "show-it",
        branch: BRANCH,
      }),
    ];
    return deriveFeatures(events, clock(T0 + 10 * MINUTE), roster, [], new Map(), merged, [], [], records)[0];
  };

  it("shows the branch's pull request on the row", () => {
    expect(finished([onBranch("open")])?.pullRequest).toBe("me/lib#402");
  });

  it("does not turn a merged one into the owner's approval of the step", () => {
    const view = finished([onBranch("merged")], new Set(["me/lib#402"]));
    expect(view?.pullRequest).toBe("me/lib#402");
    expect(view?.waiting).toBe("build");
    expect(view?.canApprove).toBe(true);
  });
});

describe("a work row carries the title of its current thread (clear-quiet-leftover-rows)", () => {
  const titled = (id: string, kind: WorkKind, start: number, sessionName: string, end = true) => {
    const all = thread(id, kind, "show-questions", start, { sessionName });
    return end ? all : all.slice(0, 2);
  };

  it("shows the title of the current step's thread without its role tag", () => {
    const events = titled("a", "feat", T0, "Builder: build show questions", false);
    expect(board(events, T0 + 2_000)[0]?.title).toBe("build show questions");
  });

  it("is replaced by the next step's title when that thread starts", () => {
    const events = [
      ...titled("a", "spec", T0, "Spec writer: spec show questions"),
      ...titled("b", "feat", T0 + 60 * MINUTE, "Builder: build show questions", false),
    ];
    expect(board(events, T0 + 61 * MINUTE)[0]?.title).toBe("build show questions");
  });

  it("keeps the last step's title between steps", () => {
    const events = titled("a", "spec", T0, "Spec writer: spec show questions");
    const [row] = board(events, T0 + 30 * MINUTE);
    expect(row?.holder).toBeUndefined();
    expect(row?.title).toBe("spec show questions");
  });

  it("has no title when no thread of the row has one", () => {
    const events = thread("a", "feat", "show-questions", T0);
    expect(board(events, T0 + 30 * MINUTE)[0]?.title).toBeUndefined();
  });
});

describe("later steps keep the feature's pull request (show-pr-status-always)", () => {
  const ref = "me/lib#402";
  const stepsWith = (reviewerNamesOne: boolean) => [
    ...thread("b", "feat", "show-it", T0, { pullRequest: ref }),
    ...thread("r", "release", "show-it", T0 + 10 * MINUTE, reviewerNamesOne ? { pullRequest: ref } : {}),
  ];

  it("lists the Builder's pull request on a later step when that step names none", () => {
    const [view] = board(stepsWith(false), T0 + 30 * MINUTE);
    expect(view?.stage).toBe("ship");
    expect(view?.pullRequests).toEqual([ref]);
  });

  it("shows a newer pull request first, and none when no step knows one", () => {
    const newer = [
      ...stepsWith(false),
      ...thread("r2", "release", "show-it", T0 + 20 * MINUTE, { pullRequest: "me/lib#410" }),
    ];
    expect(board(newer, T0 + 40 * MINUTE)[0]?.pullRequests).toEqual(["me/lib#410", ref]);
    const none = [
      ...thread("b", "feat", "show-it", T0),
      ...thread("r", "release", "show-it", T0 + 10 * MINUTE),
    ];
    expect(board(none, T0 + 30 * MINUTE)[0]?.pullRequests).toBeUndefined();
  });
});
