import { describe, expect, it } from "vitest";
import type { AgentEvent, EventSource } from "../events/index.ts";
import { loneRowsFrom } from "../work/features.ts";
import { applyEvent, emptyEngineState, seatedSessionsFrom, type Clock, type Roster } from "./index.ts";

const T0 = Date.parse("2026-12-30T10:00:00-07:00");
const clock = (ms: number): Clock => ({ now: () => new Date(ms) });
const roster: Roster = {
  agents: () => [
    { id: "generalist", scheduled: false, kind: "main-session" },
    { id: "builder", scheduled: false, kind: "claude-code-subagent" },
    { id: "reviewer", scheduled: false, kind: "claude-code-subagent" },
  ],
};

let seq = 0;
function makeEvent(
  source: EventSource,
  type: AgentEvent["type"],
  at: number,
  extra: Partial<AgentEvent> = {},
): AgentEvent {
  seq += 1;
  return {
    eventId: `coord-${String(seq)}`,
    agentId: "generalist",
    sessionId: "sess-1",
    project: "parks-and-recs",
    type,
    occurredAt: new Date(at).toISOString(),
    source,
    ...extra,
  };
}

describe("uniform coordinator delegation rule", () => {
  it.each(["claude_code_hook", "codex_hook", "antigravity_hook"] as const)(
    "marks a delegating %s session as delegated (sticky) and skips roleMissing",
    (source) => {
      let state = emptyEngineState();
      state = applyEvent(state, makeEvent(source, "prompt_received", T0, { topic: "Ship hire cards" }));
      state = applyEvent(state, makeEvent(source, "subagent_started", T0 + 1_000, { helper: "builder" }));
      state = applyEvent(state, makeEvent(source, "subagent_finished", T0 + 2_000, { helper: "builder" }));

      const [seated] = seatedSessionsFrom(state, clock(T0 + 3_000), roster);
      expect(seated?.session.state.delegated).toBe(true);
      expect(seated?.session.state.roleMissing).toBeUndefined();

      const [lone] = loneRowsFrom(state, clock(T0 + 3_000), roster);
      expect(lone?.delegated).toBe(true);
      expect(lone?.roleMissing).toBeUndefined();
      expect(lone?.topic).toBe("Ship hire cards");
      expect(lone?.firstTopic).toBe("Ship hire cards");
    },
  );

  it("keeps lone row firstTopic pinned to the initial prompt across follow-up turns", () => {
    let state = emptyEngineState();
    state = applyEvent(
      state,
      makeEvent("claude_code_hook", "prompt_received", T0, { topic: "Fix login button" }),
    );
    state = applyEvent(
      state,
      makeEvent("claude_code_hook", "subagent_started", T0 + 1_000, { helper: "builder" }),
    );
    state = applyEvent(
      state,
      makeEvent("claude_code_hook", "prompt_received", T0 + 2_000, { topic: "WOW thanks!" }),
    );

    const [lone] = loneRowsFrom(state, clock(T0 + 3_000), roster);
    expect(lone?.firstTopic).toBe("Fix login button");
    expect(lone?.topic).toBe("WOW thanks!");
  });

  it("still flags an unlabelled session that never delegates with roleMissing", () => {
    let state = emptyEngineState();
    state = applyEvent(state, makeEvent("claude_code_hook", "prompt_received", T0));

    const [seated] = seatedSessionsFrom(state, clock(T0 + 1_000), roster);
    expect(seated?.session.state.delegated).toBeUndefined();
    expect(seated?.session.state.roleMissing).toBe(true);

    const [lone] = loneRowsFrom(state, clock(T0 + 1_000), roster);
    expect(lone?.delegated).toBeUndefined();
    expect(lone?.roleMissing).toBe(true);
    expect(lone?.topic).toBeUndefined();
  });
});
