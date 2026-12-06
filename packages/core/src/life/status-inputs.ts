import type { AgentEvent } from "../events/index.ts";
import { agentStatesFrom, applyEvent, emptyEngineState, type Roster } from "../state/index.ts";
import type { WorkState } from "../state/index.ts";
import type { LifeInput } from "./day-run.ts";

/** The office looks for quiet spells every 15 seconds; a replay looks just as often, so both see the same day. */
export const QUIET_LOOK_MS = 15_000;

/**
 * Today's agent status changes, worked out again from the office's record of notes, as timestamped life inputs.
 * A restarted office replays them to pick up today's life where it was ("After an update"). It starts with
 * everyone's state at `from` (work from before then counts), then notes each change at the moment its note
 * says it happened, and each quiet spell ending within 15 seconds, up to `to`.
 */
export function statusInputs(
  events: Iterable<AgentEvent>,
  roster: Roster,
  from: number,
  to: number,
): LifeInput[] {
  const before: AgentEvent[] = [];
  const during: AgentEvent[] = [];
  for (const event of events) {
    const at = Date.parse(event.occurredAt);
    if (at < from) before.push(event);
    else if (at < to) during.push(event);
  }
  // In the order they happened; a stable sort keeps arrival order for notes at the same moment.
  during.sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt));

  let engine = before.reduce(applyEvent, emptyEngineState());
  const shown = new Map<string, WorkState>();
  const inputs: LifeInput[] = [];
  const look = (at: number) => {
    for (const { agentId, state } of agentStatesFrom(engine, { now: () => new Date(at) }, roster)) {
      if (shown.get(agentId) === state) continue;
      shown.set(agentId, state);
      inputs.push({ at, id: `status:${agentId}:${String(at)}`, kind: "status", agentId, state });
    }
  };

  look(from);
  let next = 0;
  for (let tick = from + QUIET_LOOK_MS; ; tick += QUIET_LOOK_MS) {
    // Every note up to this look, each at its own moment.
    for (let event = during.at(next); event !== undefined; event = during.at(next)) {
      const at = Date.parse(event.occurredAt);
      if (at >= Math.min(tick, to)) break;
      engine = applyEvent(engine, event);
      look(at);
      next += 1;
    }
    if (tick >= to) break;
    look(tick);
  }
  return inputs;
}
