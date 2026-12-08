import { describe, expect, it } from "vitest";
import type { AgentEvent, EventType } from "../events/index.ts";
import type { Clock, Roster, RosterAgent } from "../state/index.ts";
import { deriveFeatures, deriveLoneRows } from "./features.ts";
import { nextStage, STAGES, stageWord, waitingForWords } from "./stages.ts";
import { waitingWords } from "./waiting-words.ts";

const T0 = Date.parse("2026-12-08T10:00:00-07:00");
const MINUTE = 60_000;
const clock = (ms: number): Clock => ({ now: () => new Date(ms) });
const team: RosterAgent[] = [
  { id: "generalist", scheduled: false, kind: "main-session" },
  { id: "spec-writer", scheduled: false, kind: "claude-code-subagent" },
  { id: "ux-designer", scheduled: false, kind: "claude-code-subagent" },
  { id: "builder", scheduled: false, kind: "claude-code-subagent" },
  { id: "reviewer", scheduled: false, kind: "claude-code-subagent" },
  { id: "qa-tester", scheduled: false, kind: "claude-code-subagent" },
  { id: "release-keeper", scheduled: false, kind: "claude-code-subagent" },
];
const roster: Roster = { agents: () => team };

let counter = 0;
function note(sessionId: string, type: EventType, at: number, extra: Partial<AgentEvent> = {}): AgentEvent {
  counter += 1;
  return {
    eventId: `six-${String(counter)}`,
    agentId: "generalist",
    sessionId,
    project: "parks-and-recs",
    type,
    occurredAt: new Date(at).toISOString(),
    source: "claude_code_hook",
    ...extra,
  };
}

/** A role-titled thread on a feature: it starts, works, and (when `until` is set) ends. */
function roleThread(
  sessionId: string,
  title: string,
  start: number,
  extra: Partial<AgentEvent> = {},
  until?: number,
) {
  const base = { feature: "show-questions", sessionName: title, ...extra };
  return [
    note(sessionId, "session_started", start, base),
    note(sessionId, "prompt_received", start + 1_000, base),
    ...(until === undefined ? [] : [note(sessionId, "session_finished", until, base)]),
  ];
}

const rows = (events: AgentEvent[], now: number) => deriveFeatures(events, clock(now), roster, [], new Map());

describe("six stages", () => {
  it("runs Design, Spec, Build, Review, QA, Ship in that order", () => {
    expect(STAGES).toEqual(["design", "spec", "build", "review", "qa", "ship"]);
    expect(STAGES.map(stageWord)).toEqual(["Design", "Spec", "Build", "Review", "QA", "Ship"]);
  });

  it("puts the UX designer's thread in Design and the QA tester's in QA", () => {
    const events = [
      ...roleThread("d", "UX designer: show questions", T0, {}, T0 + 5 * MINUTE),
      ...roleThread("q", "QA tester: show questions", T0 + 60 * MINUTE),
    ];
    const [feature] = rows(events, T0 + 61 * MINUTE);
    const byStage = new Map(feature?.steps.map((s) => [s.stage, s]));
    expect(byStage.get("design")).toMatchObject({ seen: true, teammate: "ux-designer" });
    expect(byStage.get("qa")).toMatchObject({ seen: true, teammate: "qa-tester", working: true });
    expect(feature?.stage).toBe("qa");
  });

  it("lists a real feature's steps without Design until a prototype is seen", () => {
    const events = roleThread("b", "Builder: show questions", T0);
    const [feature] = rows(events, T0 + MINUTE);
    expect(feature?.steps.map((s) => s.stage)).toEqual(["spec", "build", "review", "qa", "ship"]);
  });

  it("lists Design first once a UX designer thread has worked on it", () => {
    const events = roleThread("d", "UX designer: show questions", T0);
    const [feature] = rows(events, T0 + MINUTE);
    expect(feature?.steps.map((s) => s.stage)).toEqual(["design", "spec", "build", "review", "qa", "ship"]);
  });

  it("lists a quick fix as Build, Review and Ship only", () => {
    const events = roleThread("q", "Quick fix: typo", T0);
    const [feature] = rows(events, T0 + MINUTE);
    expect(feature?.steps.map((s) => s.stage)).toEqual(["build", "review", "ship"]);
  });

  it("names the role a row waits for", () => {
    expect(STAGES.map(waitingForWords)).toEqual([
      "Waiting for a UX designer",
      "Waiting for a Spec writer",
      "Waiting for a Builder",
      "Waiting for a Reviewer",
      "Waiting for a QA tester",
      "Waiting for a Release keeper",
    ]);
  });

  it("finds the next stage inside the row's own chain", () => {
    expect(nextStage("build", ["build", "review", "ship"])).toBe("review");
    expect(nextStage("review", ["build", "review", "ship"])).toBe("ship");
    expect(nextStage("review")).toBe("qa");
    expect(nextStage("ship")).toBeUndefined();
  });
});

describe("who holds the row", () => {
  it("credits each step to the teammate and the model of the thread that did it", () => {
    const events = [
      ...roleThread("s", "Spec writer: show questions", T0, { model: "claude-sonnet-5-5" }, T0 + 5 * MINUTE),
      ...roleThread("b", "Builder: show questions", T0 + 30 * MINUTE, { model: "claude-opus-5-5" }),
    ];
    const [feature] = rows(events, T0 + 31 * MINUTE);
    const byStage = new Map(feature?.steps.map((s) => [s.stage, s]));
    expect(byStage.get("spec")).toMatchObject({ teammate: "spec-writer", model: "claude-sonnet-5-5" });
    expect(byStage.get("build")).toMatchObject({ teammate: "builder", model: "claude-opus-5-5" });
  });

  it("makes the holder the teammate of the current step while its thread is open", () => {
    const events = [
      ...roleThread("s", "Spec writer: x", T0, {}, T0 + 5 * MINUTE),
      ...roleThread("b", "Builder: x", T0 + 30 * MINUTE),
    ];
    expect(rows(events, T0 + 31 * MINUTE)[0]).toMatchObject({ stage: "build", holder: "builder" });
  });

  it("says the row waits for the next role once the thread closes, with no holder", () => {
    const events = roleThread("b", "Builder: x", T0, {}, T0 + 5 * MINUTE);
    const [feature] = rows(events, T0 + 10 * MINUTE);
    expect(feature?.holder).toBeUndefined();
    expect(feature?.waitingFor).toBe("review");
  });

  it("follows a quick fix from Build to Ship", () => {
    const events = roleThread("q", "Quick fix: x", T0, {}, T0 + 5 * MINUTE);
    expect(rows(events, T0 + 10 * MINUTE)[0]?.waitingFor).toBe("review");
  });

  it("gives the reviewer the row when a Reviewer thread starts, and keeps Build with the builder", () => {
    const events = [
      ...roleThread("b", "Builder: x", T0, {}, T0 + 5 * MINUTE),
      ...roleThread("r", "Reviewer: x", T0 + 20 * MINUTE),
    ];
    const [feature] = rows(events, T0 + 21 * MINUTE);
    expect(feature).toMatchObject({ stage: "review", holder: "reviewer" });
    expect(feature?.waitingFor).toBeUndefined();
    expect(feature?.steps.find((s) => s.stage === "build")?.teammate).toBe("builder");
  });

  it("links each row to the thread that holds it", () => {
    const events = roleThread("b", "Builder: x", T0, { threadId: "thr-1" });
    expect(rows(events, T0 + MINUTE)[0]?.threadId).toBe("thr-1");
  });
});

describe("work with no feature", () => {
  it("shows as a one-step row without creating a feature", () => {
    const events = [
      note("g", "session_started", T0, {
        sessionName: "Builder: why is it slow",
        model: "claude-sonnet-5-5",
      }),
      note("g", "prompt_received", T0 + 1_000, { sessionName: "Builder: why is it slow" }),
    ];
    expect(rows(events, T0 + MINUTE)).toEqual([]);
    const lone = deriveLoneRows(events, clock(T0 + MINUTE), roster);
    expect(lone).toHaveLength(1);
    expect(lone[0]).toMatchObject({
      project: "parks-and-recs",
      stage: "build",
      teammate: "builder",
      model: "claude-sonnet-5-5",
      working: true,
    });
  });

  it("gives a Generalist thread a row with no stage", () => {
    const events = [note("g", "prompt_received", T0, { sessionName: "Generalist: look into mail" })];
    const [row] = deriveLoneRows(events, clock(T0 + MINUTE), roster);
    expect(row?.teammate).toBe("generalist");
    expect(row?.stage).toBeUndefined();
  });

  it("leaves a thread out once it closes", () => {
    const events = [
      note("g", "prompt_received", T0, { sessionName: "Generalist: look into mail" }),
      note("g", "session_finished", T0 + MINUTE, { sessionName: "Generalist: look into mail" }),
    ];
    expect(deriveLoneRows(events, clock(T0 + 5 * MINUTE), roster)).toEqual([]);
  });

  it("does not repeat a thread that belongs to a feature", () => {
    const events = roleThread("b", "Builder: x", T0);
    expect(deriveLoneRows(events, clock(T0 + MINUTE), roster)).toEqual([]);
  });
});

describe("what a waiting thread says", () => {
  const session = (over: object) =>
    ({ state: "blocked", runsIn: "terminal", ...over }) as Parameters<typeof waitingWords>[0];

  it("names the tool and offers Allow and Not now on this computer", () => {
    expect(waitingWords(session({ tool: "Bash", statusLine: "Needs approval" }))).toEqual({
      kind: "allow",
      text: "Allow this action",
      tool: "Bash",
      canAnswer: true,
    });
  });

  it("says the thread is waiting, without buttons, when it runs in the cloud", () => {
    expect(waitingWords(session({ tool: "Bash", runsIn: "cloud" }))).toMatchObject({
      kind: "allow",
      canAnswer: false,
    });
  });

  it("says it asked a question", () => {
    expect(waitingWords(session({ statusLine: "Asked you a question" }))).toEqual({
      kind: "question",
      text: "Asked you a question",
      canAnswer: false,
    });
  });

  it("says only Needs you when it does not know why", () => {
    expect(waitingWords(session({}))).toEqual({ kind: "needs-you", text: "Needs you", canAnswer: false });
  });

  it("says nothing for a thread that is not waiting", () => {
    expect(waitingWords(session({ state: "working" }))).toBeUndefined();
  });
});
