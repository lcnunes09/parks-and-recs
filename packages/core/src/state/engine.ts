import type { AgentEvent } from "../events/index.ts";
import { TRANSITIONS, type WorkState } from "./work-states.ts";

export interface SessionState {
  readonly agentId: string;
  readonly sessionId: string;
  readonly project: string;
  readonly state: WorkState;
  /** Only set while calling_tool. */
  readonly tool?: string;
  /** Time of the latest applied event, in milliseconds since the epoch. */
  readonly lastEventAt: number;
}

/** Immutable snapshot of everything the engine has applied so far. */
export interface EngineState {
  readonly sessions: ReadonlyMap<string, SessionState>;
  readonly seenEventIds: ReadonlySet<string>;
}

export function emptyEngineState(): EngineState {
  return { sessions: new Map(), seenEventIds: new Set() };
}

/** Sessions are keyed per agent, so two agents can never clash on a session id. */
function sessionKey(event: Pick<AgentEvent, "agentId" | "sessionId">): string {
  return JSON.stringify([event.agentId, event.sessionId]);
}

/**
 * Applies one validated event and returns a new state; the input is never modified (pure).
 * - A duplicate event id returns the very same state object (nothing changed).
 * - An event older than the session's latest event is remembered but does not rewind it.
 */
export function applyEvent(current: EngineState, event: AgentEvent): EngineState {
  if (current.seenEventIds.has(event.eventId)) return current;

  const seenEventIds = new Set(current.seenEventIds).add(event.eventId);
  const key = sessionKey(event);
  const previous = current.sessions.get(key);
  const occurredAt = Date.parse(event.occurredAt);

  if (previous && occurredAt < previous.lastEventAt) {
    return { sessions: current.sessions, seenEventIds };
  }

  const state = TRANSITIONS[event.type];
  const next: SessionState = {
    agentId: event.agentId,
    sessionId: event.sessionId,
    project: event.project,
    state,
    lastEventAt: occurredAt,
    ...(state === "calling_tool" && event.tool !== undefined ? { tool: event.tool } : {}),
  };
  return { sessions: new Map(current.sessions).set(key, next), seenEventIds };
}
