import { describe, expect, it } from "vitest";
import type { AgentEvent, EventType } from "../events/index.ts";
import type { Clock, Roster, RosterAgent } from "../state/index.ts";
import { deriveFeatures, deriveLoneRows } from "./features.ts";
import type { PullRequestRecord } from "./pull-requests.ts";

const REPO = "lcnunes09/parks-and-recs";
const T0 = Date.parse("2026-12-20T10:00:00-07:00");
const MINUTE = 60_000;
const clock = (ms: number): Clock => ({ now: () => new Date(ms) });
const team: RosterAgent[] = [
  { id: "spec-writer", scheduled: false, kind: "claude-code-subagent" },
  { id: "builder", scheduled: false, kind: "claude-code-subagent" },
  { id: "generalist", scheduled: false, kind: "main-session" },
];
const roster: Roster = { agents: () => team };
let counter = 0;
function note(type: EventType, at: number, extra: Partial<AgentEvent> = {}): AgentEvent {
  counter += 1;
  return {
    eventId: `fp-${String(counter)}`,
    agentId: "generalist",
    sessionId: "s1",
    project: "parks-and-recs",
    type,
    occurredAt: new Date(at).toISOString(),
    source: "claude_code_hook",
    feature: "topic",
    sessionName: "Spec writer: Topic",
    ...extra,
  };
}
const rec = (number: number, state: PullRequestRecord["state"], branch = "feat/x"): PullRequestRecord => ({
  repo: REPO,
  number,
  branch,
  state,
});
const view = (events: AgentEvent[], records: PullRequestRecord[] = [], at = T0 + 10 * MINUTE) =>
  deriveFeatures(events, clock(at), roster, [], new Map(), new Set(), [], [], records)[0];

const specThread = (extra: Partial<AgentEvent> = {}) => [
  note("session_started", T0, { sessionId: "spec", ...extra }),
  note("tool_finished", T0 + 1_000, { sessionId: "spec", pullRequest: `${REPO}#246`, ...extra }),
  note("tool_finished", T0 + 2_000, { sessionId: "spec", pullRequest: `${REPO}#250`, ...extra }),
  note("session_finished", T0 + MINUTE, { sessionId: "spec", ...extra }),
];
const buildThread = () => [
  note("session_started", T0 + 2 * MINUTE, {
    sessionId: "build",
    sessionName: "Builder: Topic",
    pullRequest: `${REPO}#247`,
  }),
  note("tool_finished", T0 + 3 * MINUTE, {
    sessionId: "build",
    sessionName: "Builder: Topic",
    pullRequest: `${REPO}#247`,
  }),
];

describe("every pull request of a feature row", () => {
  it("lists what each thread of the feature reported, newest first", () => {
    const features = view([...specThread(), ...buildThread()]);
    expect(features?.pullRequests).toEqual([`${REPO}#250`, `${REPO}#247`, `${REPO}#246`]);
  });

  it("adds pull requests found on the thread's own branch, never on a shared branch", () => {
    const events = specThread({ branch: "feat/x" });
    const found = view(events, [rec(251, "open", "feat/x"), rec(9, "open", "other")]);
    expect(found?.pullRequests).toContain(`${REPO}#251`);
    expect(found?.pullRequests).not.toContain(`${REPO}#9`);
    const shared = view(specThread({ branch: "main" }), [rec(8, "open", "main")]);
    expect(shared?.pullRequests).not.toContain(`${REPO}#8`);
  });

  it("is empty when no thread reported one", () => {
    const quiet = view([note("session_started", T0)]);
    expect(quiet?.pullRequests ?? []).toEqual([]);
  });

  it("belongs to a thread with no feature as well", () => {
    const events = [
      note("session_started", T0),
      note("tool_finished", T0 + 1, { pullRequest: `${REPO}#5` }),
      note("tool_finished", T0 + 2, { pullRequest: `${REPO}#6` }),
    ].map(({ feature: _feature, ...rest }) => rest);
    const rows = deriveLoneRows(events, clock(T0 + 3), roster, new Map(), []);
    expect(rows[0]?.pullRequests).toEqual([`${REPO}#6`, `${REPO}#5`]);
  });
});

describe("the stage track follows the newest open pull request", () => {
  const open = (...numbers: number[]) => numbers.map((n) => rec(n, "open", "x"));

  it("shows the build step when the build's pull request is open, though the spec thread spoke last", () => {
    const events = [
      ...buildThread(),
      ...specThread().map((e, i) => ({ ...e, occurredAt: new Date(T0 + 5 * MINUTE + i).toISOString() })),
    ];
    const features = view(events, [...open(247), rec(246, "merged"), rec(250, "merged")]);
    expect(features?.stage).toBe("build");
  });

  it("never moves back: an open pull request of an earlier step does not pull the track back", () => {
    const events = [...specThread(), ...buildThread()];
    // Only the spec's pull request is open; the build's merged.
    const features = view(events, [rec(246, "merged"), rec(250, "open"), rec(247, "merged")]);
    expect(features?.stage).toBe("build");
  });

  it("falls back to the thread's own stage when no open pull request names a step", () => {
    const features = view(specThread(), []);
    expect(features?.stage).toBe("spec");
  });

  it("does not read a status: a failing reading changes nothing", () => {
    const failing = { ...rec(250, "open", "x"), health: { merge: "clean", checks: "failing" } } as const;
    expect(view(specThread(), [failing])?.stage).toBe("spec");
  });
});
