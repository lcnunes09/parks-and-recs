import { describe, expect, it } from "vitest";
import type { AgentEvent, EventType } from "../events/index.ts";
import type { Clock, Roster, RosterAgent } from "../state/index.ts";
import { deriveFeatures } from "./features.ts";

const T0 = Date.parse("2026-12-08T10:00:00-07:00");
const MINUTE = 60_000;
const clock = (ms: number): Clock => ({ now: () => new Date(ms) });
const team: RosterAgent[] = [
  { id: "generalist", scheduled: false, kind: "main-session" },
  { id: "spec-writer", scheduled: false, kind: "claude-code-subagent" },
  { id: "ux-designer", scheduled: false, kind: "claude-code-subagent" },
  { id: "builder", scheduled: false, kind: "claude-code-subagent" },
];
const roster: Roster = { agents: () => team };

let counter = 0;
function note(sessionId: string, type: EventType, at: number, extra: Partial<AgentEvent> = {}): AgentEvent {
  counter += 1;
  return {
    eventId: `pr-${String(counter)}`,
    agentId: "generalist",
    sessionId,
    project: "parks-and-recs",
    type,
    occurredAt: new Date(at).toISOString(),
    source: "claude_code_hook",
    feature: "show-questions",
    ...extra,
  };
}

/** A thread that ran for a minute and ended, optionally having opened a pull request. */
const finishedThread = (sessionId: string, title: string, start: number, pullRequest?: string) => {
  const extra = { sessionName: title, ...(pullRequest === undefined ? {} : { pullRequest }) };
  return [
    note(sessionId, "session_started", start, extra),
    note(sessionId, "prompt_received", start + 1_000, extra),
    note(sessionId, "session_finished", start + MINUTE, extra),
  ];
};

const feature = (events: AgentEvent[]) =>
  deriveFeatures(events, clock(T0 + 10 * MINUTE), roster, [], new Map())[0];

describe("a row carries its pull request", () => {
  it("puts the pull request on the step of the thread that opened it", () => {
    const view = feature(finishedThread("s1", "Spec writer: Questions", T0, "lcnunes09/parks-and-recs#300"));
    expect(view?.steps.find((s) => s.stage === "spec")?.pullRequest).toBe("lcnunes09/parks-and-recs#300");
    expect(view?.steps.find((s) => s.stage === "build")?.pullRequest).toBeUndefined();
  });

  it("gives the row the pull request of its current step", () => {
    const view = feature([
      ...finishedThread("s1", "Spec writer: Questions", T0, "lcnunes09/parks-and-recs#300"),
      ...finishedThread("s2", "Builder: Questions", T0 + 2 * MINUTE, "lcnunes09/parks-and-recs#301"),
    ]);
    expect(view?.stage).toBe("build");
    expect(view?.pullRequest).toBe("lcnunes09/parks-and-recs#301");
  });

  it("lets the owner approve a waiting step with no pull request, such as a prototype", () => {
    const view = feature(finishedThread("s1", "UX designer: Questions", T0));
    expect(view?.waiting).toBe("design");
    expect(view?.canApprove).toBe(true);
  });

  it("never offers Approve on a waiting step that has a pull request", () => {
    const view = feature(finishedThread("s1", "Spec writer: Questions", T0, "lcnunes09/parks-and-recs#300"));
    expect(view?.waiting).toBe("spec");
    expect(view?.canApprove).toBe(false);
  });

  it("says nothing about approving when no step waits", () => {
    const view = deriveFeatures(
      [
        note("s1", "session_started", T0, { sessionName: "Spec writer: Questions" }),
        note("s1", "prompt_received", T0 + 1_000, { sessionName: "Spec writer: Questions" }),
      ],
      clock(T0 + 2_000),
      roster,
      [],
      new Map(),
    )[0];
    expect(view?.waiting).toBeUndefined();
    expect(view?.canApprove).toBeUndefined();
  });
});

describe("a row with several pull requests (cleanup-gaps)", () => {
  const BRANCH = "claude/project-thread-abc123";
  const REPO = "lcnunes09/parks-and-recs";
  const records = [343, 345, 347, 359, 368, 369].map((number) => ({
    repo: REPO,
    number,
    branch: BRANCH,
    state: number >= 368 ? ("open" as const) : ("merged" as const),
  }));
  const events = (() => {
    const extra = {
      sessionName: "Builder: connect every project",
      branch: BRANCH,
      pullRequest: `${REPO}#343`,
    };
    return [note("s1", "session_started", T0, extra), note("s1", "prompt_received", T0 + 1_000, extra)];
  })();

  it("shows the newest open pull request on the row and its build step", () => {
    const view = deriveFeatures(
      events,
      clock(T0 + MINUTE),
      roster,
      [],
      new Map(),
      new Set(),
      [],
      [],
      records,
    )[0];
    expect(view?.pullRequest).toBe(`${REPO}#369`);
    expect(view?.steps.find((s) => s.stage === "build")?.pullRequest).toBe(`${REPO}#369`);
  });

  it("still shows the noted one while the office reads nothing", () => {
    const view = deriveFeatures(events, clock(T0 + MINUTE), roster, [], new Map())[0];
    expect(view?.pullRequest).toBe(`${REPO}#343`);
  });
});
