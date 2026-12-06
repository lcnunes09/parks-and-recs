import type { AgentEvent, PermissionMode, RunsIn } from "../events/index.ts";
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
  /** Only set while calling_tool, or while blocked at a gate for that tool. */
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
  /** The computer the deciding session runs on; absent for this computer and the cloud (one-office). */
  readonly device?: string;
  /** Where a cloud request came from: the environment's name and the start code (only for cloud work). */
  readonly cloudEnv?: string;
  readonly startedFrom?: string;
  /**
   * When the agent is busy on more than one of your computers: each busy session, most urgent first, with its
   * computer (absent for this one). Absent when all its work is in one place.
   */
  readonly places?: readonly AgentPlace[];
  /** Harness facts: when the office last heard from any of the agent's sessions… */
  readonly lastHeardAt?: number;
  /** …the permission mode from its latest session that reported one… */
  readonly permissionMode?: PermissionMode;
  /** …and, while a hand-off is open, the agent that started it as a helper. */
  readonly helperOf?: string;
}

/** One busy session of an agent, and the computer it runs on (absent for this computer). */
export interface AgentPlace {
  readonly device?: string;
  readonly state: WorkState;
}

/** States in which a session is not doing or waiting on anything, so it is not listed as a place. */
const AT_REST: ReadonlySet<WorkState> = new Set(["idle", "done", "clocked_out"]);

/** Every busy session, when they run on more than one computer (spec: "One agent on two computers"). */
function placesOf(byPriority: readonly SessionState[]): AgentPlace[] | undefined {
  const busy = byPriority.filter((session) => !AT_REST.has(session.state));
  if (new Set(busy.map((session) => session.device)).size < 2) return undefined;
  return busy.map((session) => ({
    ...(session.device !== undefined ? { device: session.device } : {}),
    state: session.state,
  }));
}

/** Falls back to idle when a session has been quiet for longer than its state allows. */
export function withQuietPeriod(session: SessionState, nowMs: number): SessionState {
  const limit = QUIET_PERIODS_MS[session.state];
  if (limit === undefined || nowMs - session.lastEventAt < limit) return session;
  // A session that went quiet has no tool in hand, and a hand-off it never closed is over.
  const { tool: _tool, statusLine: _statusLine, helpers: _helpers, ...rest } = session;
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
  const shown = displayFor({ id: member.agentId, scheduled: false }, member.sessions, new Map());
  if (member.atDesk) return shown;
  const { tool: _tool, statusLine: _statusLine, topic: _topic, ...rest } = shown;
  return { ...rest, state: "clocked_out", since: member.lastEventAt + CLOUD_QUIET_MS };
}

/** The harness facts read across all of an agent's sessions, not only the one that decided the status. */
function harnessFacts(
  agentId: string,
  sessions: readonly SessionState[],
  startedBy: ReadonlyMap<string, string>,
) {
  const latestFirst = [...sessions].sort((a, b) => b.lastEventAt - a.lastEventAt);
  const lastHeardAt = latestFirst[0]?.lastEventAt;
  const permissionMode = latestFirst.find((s) => s.permissionMode !== undefined)?.permissionMode;
  const helperOf = startedBy.get(agentId);
  return {
    ...(lastHeardAt !== undefined ? { lastHeardAt } : {}),
    ...(permissionMode !== undefined ? { permissionMode } : {}),
    ...(helperOf !== undefined ? { helperOf } : {}),
  };
}

/** Helper → the agent that started it, from every open hand-off; the most recently heard-from one wins. */
function openHandOffs(sessions: Iterable<SessionState>): Map<string, string> {
  const startedBy = new Map<string, string>();
  const byAge = [...sessions].sort((a, b) => a.lastEventAt - b.lastEventAt);
  for (const session of byAge)
    for (const helper of session.helpers ?? []) startedBy.set(helper, session.agentId);
  return startedBy;
}

/** The environment's name and the start code, only when the session runs in the cloud. */
function cloudFacts(session: SessionState): Pick<AgentDisplayState, "cloudEnv" | "startedFrom"> {
  if (session.runsIn !== "cloud") return {};
  return {
    ...(session.cloudEnv !== undefined ? { cloudEnv: session.cloudEnv } : {}),
    ...(session.startedFrom !== undefined ? { startedFrom: session.startedFrom } : {}),
  };
}

function displayFor(
  agent: RosterAgent,
  sessions: readonly SessionState[],
  startedBy: ReadonlyMap<string, string>,
): AgentDisplayState {
  const facts = harnessFacts(agent.id, sessions, startedBy);
  const byPriority = [...sessions].sort(comparePriority);
  const [winner] = byPriority;
  if (!winner) return { agentId: agent.id, state: agent.scheduled ? "clocked_out" : "idle", ...facts };
  const places = placesOf(byPriority);
  return {
    ...facts,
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
    ...(winner.device !== undefined ? { device: winner.device } : {}),
    ...cloudFacts(winner),
    ...(places !== undefined ? { places } : {}),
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

  const startedBy = openHandOffs([...sessionsByAgent.values()].flat());
  const team = roster
    .agents()
    .map((agent) => displayFor(agent, sessionsByAgent.get(agent.id) ?? [], startedBy));
  return [...team, ...cloudCrewFrom(sessionsByAgent, nowMs).map(cloudDisplay)];
}
