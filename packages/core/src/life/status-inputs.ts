import type { AgentEvent } from "../events/index.ts";
import {
  agentStatesFrom,
  applyEvent,
  emptyEngineState,
  type EngineState,
  type Roster,
} from "../state/index.ts";
import type { WorkState } from "../state/index.ts";
import type { LifeInput } from "./day-run.ts";

/** The office looks for quiet spells every 15 seconds; a replay looks just as often, so both see the same day. */
export const QUIET_LOOK_MS = 15_000;

const NO_IDS: ReadonlySet<string> = new Set();

/**
 * `applyEvent` without its growing list of every id seen, which the functions here keep themselves: copying that
 * list for each note made a long history slow (each note copied every id before it).
 */
const apply = (engine: EngineState, event: AgentEvent): EngineState =>
  applyEvent({ ...engine, seenEventIds: NO_IDS }, event);

/** Each note once, by its id: the first one heard wins. */
function once(events: Iterable<AgentEvent>): AgentEvent[] {
  const seen = new Set<string>();
  const kept: AgentEvent[] = [];
  for (const event of events) {
    if (seen.has(event.eventId)) continue;
    seen.add(event.eventId);
    kept.push(event);
  }
  return kept;
}

/**
 * Everyone's work as it stood at `from`, from every note before then. The office works it out once a day and
 * passes it to `statusInputs`, so the day's statuses can be worked out again quickly whenever a note comes in.
 */
export function workAt(events: Iterable<AgentEvent>, from: number): EngineState {
  return once(events)
    .filter((event) => Date.parse(event.occurredAt) < from)
    .reduce(apply, emptyEngineState());
}

/**
 * Today's agent status changes, worked out again from the office's record of notes, as timestamped life inputs.
 * A restarted office replays them to pick up today's life where it was ("After an update"). It starts with
 * everyone's state at `from` (work from before then counts), then notes each change at the moment its note
 * says it happened, and each quiet spell ending within 15 seconds, up to `to`. `start` is the work at `from` when
 * already worked out (`workAt`); notes before `from` are then not read again.
 */
export function statusInputs(
  events: Iterable<AgentEvent>,
  roster: Roster,
  from: number,
  to: number,
  start?: EngineState,
): LifeInput[] {
  const during: AgentEvent[] = [];
  const all = once(events);
  for (const event of all) {
    const at = Date.parse(event.occurredAt);
    if (at >= from && at < to) during.push(event);
  }
  // In the order they happened; a stable sort keeps arrival order for notes at the same moment.
  during.sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt));

  let engine = start ?? workAt(all, from);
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
      engine = apply(engine, event);
      look(at);
      next += 1;
    }
    if (tick >= to) break;
    look(tick);
  }
  return inputs;
}
