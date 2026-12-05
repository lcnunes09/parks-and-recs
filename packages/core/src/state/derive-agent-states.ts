import type { AgentEvent, RunsIn } from "../events/index.ts";
import { CLOUD_QUIET_MS, cloudCrewFrom, type CloudCrewMember } from "./cloud-crew.ts";
import { applyEvent, emptyEngineState, type EngineState, type SessionState } from "./engine.ts";
import type { Clock, Roster, RosterAgent } from "./ports.ts";
import { QUIET_PERIODS_MS, WORK_STATE_PRIORITY, type WorkState } from "./work-states.ts";

/** What the office shows for one agent. */
export interface AgentDisplayState {
  readonly agentId: string;
  readonly state: WorkState;
  /** The project of the session that decided the state. Absent when the agent has no sessions. */
  readonly project?: string;
  /** Only set while calling_tool. */
  readonly tool?: string;
  /** When the shown state started, in milliseconds since the epoch. Absent when the agent has no sessions. */
  readonly since?: number;
  /** The agent's own one-line status, when its latest notes in this state carried one. */
  readonly statusLine?: string;
  /** When the deciding session began. Absent when the agent has no sessions. */
  readonly sessionSince?: number;
  /** The deciding session's facts, when Claude Code reported them (For you). */
  readonly model?: string;
  readonly runsIn?: RunsIn;
  readonly sessionName?: string;
  readonly topic?: string;
}

/** Falls back to idle when a session has been quiet for longer than its state allows. */
export function withQuietPeriod(session: SessionState, nowMs: number): SessionState {
  const limit = QUIET_PERIODS_MS[session.state];
  if (limit === undefined || nowMs - session.lastEventAt < limit) return session;
  const { tool: _tool, statusLine: _statusLine, ...rest } = session;
  return { ...rest, state: "idle", stateSince: session.lastEventAt + limit };
}

const rank = (state: WorkState): number => WORK_STATE_PRIORITY.indexOf(state);

/** Highest priority first; ties go to the most recent session, then the session id (deterministic). */
function comparePriority(a: SessionState, b: SessionState): number {
  return (
    rank(a.state) - rank(b.state) || b.lastEventAt - a.lastEventAt || a.sessionId.localeCompare(b.sessionId)
  );
}

/** A Cloud crew member away from its desk shows as off shift, from the moment it went quiet. */
function cloudDisplay(member: CloudCrewMember): AgentDisplayState {
  const shown = displayFor({ id: member.agentId, scheduled: false }, member.sessions);
  if (member.atDesk) return shown;
  const { tool: _tool, statusLine: _statusLine, topic: _topic, ...rest } = shown;
  return { ...rest, state: "clocked_out", since: member.lastEventAt + CLOUD_QUIET_MS };
}

function displayFor(agent: RosterAgent, sessions: readonly SessionState[]): AgentDisplayState {
  const [winner] = [...sessions].sort(comparePriority);
  if (!winner) return { agentId: agent.id, state: agent.scheduled ? "clocked_out" : "idle" };
  return {
    agentId: agent.id,
    state: winner.state,
    project: winner.project,
    since: winner.stateSince,
    ...(winner.tool !== undefined ? { tool: winner.tool } : {}),
    ...(winner.statusLine !== undefined ? { statusLine: winner.statusLine } : {}),
    sessionSince: winner.sessionSince,
    ...(winner.model !== undefined ? { model: winner.model } : {}),
    ...(winner.runsIn !== undefined ? { runsIn: winner.runsIn } : {}),
    ...(winner.sessionName !== undefined ? { sessionName: winner.sessionName } : {}),
    ...(winner.topic !== undefined ? { topic: winner.topic } : {}),
  };
}

/**
 * Replays events in arrival order, applies quiet periods at `clock.now()`, and returns one
 * displayed state per roster agent, in roster order, followed by the Cloud crew in the order they arrived.
 * Same events + same clock = same result.
 */
export function deriveAgentStates(
  events: Iterable<AgentEvent>,
  clock: Clock,
  roster: Roster,
): AgentDisplayState[] {
  let engine = emptyEngineState();
  for (const event of events) engine = applyEvent(engine, event);
  return agentStatesFrom(engine, clock, roster);
}

/**
 * The same answer as `deriveAgentStates`, from an engine state that was built up one event at a
 * time. Long-running programs (the server) use this so they never replay the whole history per note.
 */
export function agentStatesFrom(engine: EngineState, clock: Clock, roster: Roster): AgentDisplayState[] {
  const nowMs = clock.now().getTime();
  const sessionsByAgent = new Map<string, SessionState[]>();
  for (const session of engine.sessions.values()) {
    const list = sessionsByAgent.get(session.agentId) ?? [];
    list.push(withQuietPeriod(session, nowMs));
    sessionsByAgent.set(session.agentId, list);
  }

  const team = roster.agents().map((agent) => displayFor(agent, sessionsByAgent.get(agent.id) ?? []));
  return [...team, ...cloudCrewFrom(sessionsByAgent, nowMs).map(cloudDisplay)];
}
