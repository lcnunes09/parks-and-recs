import type { AgentEvent, PermissionMode, RunsIn } from "../events/index.ts";
import { projectBase } from "./project-label.ts";
import { CLOUD_QUIET_MS, isCloudCrew, mainAgentOf } from "./cloud-crew.ts";
import { applyEvent, emptyEngineState, sessionKey, type EngineState, type SessionState } from "./engine.ts";
import { SEAT_QUIET_MS, seatEnd } from "./seat-end.ts";
import { outsideToolOf, outsideToolOfSource } from "../team/outside-tools.ts";
import { seatThreads, type ExtraTeammate, type Seat, type SeatingInput } from "./thread-seating.ts";
import type { Clock, Roster, RosterAgent } from "./ports.ts";
import {
  CLOUD_QUIET_PERIODS_MS,
  QUIET_PERIODS_MS,
  WORK_STATE_PRIORITY,
  type WorkState,
} from "./work-states.ts";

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
  /** The deciding session's facts, when Claude Code reported them (For you). */
  readonly sessionSince?: number;
  readonly model?: string;
  /** The outside tool the deciding session runs in (add-antigravity-agent), such as "Antigravity". */
  readonly outsideTool?: string;
  readonly runsIn?: RunsIn;
  readonly sessionName?: string;
  /** The feature (branch topic) the deciding session works on (work-pipeline). */
  readonly feature?: string;
  /** True when the deciding thread named no role and sits at a holding place until one is chosen (seat-threads-by-role). */
  readonly roleMissing?: true;
  /** True when the deciding thread is a quick fix (the Builder's short chain). */
  readonly quick?: true;
  readonly topic?: string;
  /** The computer the deciding session runs on; absent for this computer and the cloud (one-office). */
  readonly device?: string;
  /** Where a cloud request came from: the environment's name and the start code (only for cloud work). */
  readonly cloudEnv?: string;
  readonly startedFrom?: string;
  /** The Claude cloud thread the session runs in (only for cloud sessions), for "Open the thread". */
  readonly threadId?: string;
  /** The pull request the deciding session opened, as owner/repo#number, for "Show me" (any session). */
  readonly pullRequest?: string;
  /** Every pull request the deciding session reported (up to five, oldest first), for the Board's lines. */
  readonly pullRequests?: readonly string[];
  /**
   * When the agent is busy on more than one of your computers: each busy session, most urgent first, with its
   * computer (absent for this one). Absent when all its work is in one place.
   */
  readonly places?: readonly AgentPlace[];
  /** Set for an extra teammate (one-teammate-per-thread): who they are, since they are not on the team list. */
  readonly extra?: ExtraTeammate;
  /** Harness facts: when the office last heard from any of the agent's sessions… */
  readonly lastHeardAt?: number;
  /** …the permission mode from its latest session that reported one… */
  readonly permissionMode?: PermissionMode;
  /** …and, while a hand-off is open, the agent that started it as a helper. */
  readonly helperOf?: string;
  /** True for a hired agent that has not reported yet (new-agents-join-office); the first real note ends it. */
  readonly newHire?: true;
}

/** One busy session of an agent, and the computer it runs on (absent for this computer). */
export interface AgentPlace {
  readonly device?: string;
  /** True for a session in Claude's cloud, with the environment's name when it gave one. */
  readonly cloud?: true;
  readonly cloudEnv?: string;
  readonly state: WorkState;
}

/** States in which a session is not doing or waiting on anything, so it is not listed as a place. */
const AT_REST: ReadonlySet<WorkState> = new Set(["idle", "done", "clocked_out"]);

/**
 * Where a session runs, as a key: a computer's name, this computer, or one cloud thread. Each cloud thread is its
 * own place, so two threads in one environment are both listed.
 */
const whereKey = (session: SessionState): string =>
  session.runsIn === "cloud" ? `cloud:${session.sessionId}` : `computer:${session.device ?? ""}`;

function placeOf(session: SessionState): AgentPlace {
  if (session.runsIn === "cloud") {
    return {
      cloud: true,
      ...(session.cloudEnv !== undefined ? { cloudEnv: session.cloudEnv } : {}),
      state: session.state,
    };
  }
  return { ...(session.device !== undefined ? { device: session.device } : {}), state: session.state };
}

/**
 * Every busy session, when they run in more than one place (one-office: "One agent on two computers";
 * cloud-work-at-desks: "Two cloud threads", "Cloud and laptop").
 */
function placesOf(byPriority: readonly SessionState[]): AgentPlace[] | undefined {
  const busy = byPriority.filter((session) => !AT_REST.has(session.state));
  if (new Set(busy.map(whereKey)).size < 2) return undefined;
  return busy.map(placeOf);
}

/** Falls back to idle when a session has been quiet for longer than its state allows. */
export function withQuietPeriod(session: SessionState, nowMs: number): SessionState {
  const limit = (session.runsIn === "cloud" ? CLOUD_QUIET_PERIODS_MS : QUIET_PERIODS_MS)[session.state];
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
function cloudFacts(session: SessionState): Pick<AgentDisplayState, "cloudEnv" | "startedFrom" | "threadId"> {
  if (session.runsIn !== "cloud") return {};
  return {
    ...(session.cloudEnv !== undefined ? { cloudEnv: session.cloudEnv } : {}),
    ...(session.startedFrom !== undefined ? { startedFrom: session.startedFrom } : {}),
    ...(session.threadId !== undefined ? { threadId: session.threadId } : {}),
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
  if (!winner)
    return {
      agentId: agent.id,
      state: agent.scheduled ? "clocked_out" : "idle",
      ...facts,
      ...(agent.newHire === true ? { newHire: true as const } : {}),
    };
  const places = placesOf(byPriority);
  const outsideTool = outsideToolOfSource(winner.source);
  return {
    ...facts,
    agentId: agent.id,
    state: winner.state,
    project: projectBase(winner.project, agent.area),
    since: winner.stateSince,
    ...(winner.tool !== undefined ? { tool: winner.tool } : {}),
    ...(winner.statusLine !== undefined ? { statusLine: winner.statusLine } : {}),
    sessionSince: winner.sessionSince,
    ...(winner.model !== undefined ? { model: winner.model } : {}),
    ...(outsideTool !== undefined ? { outsideTool } : {}),
    ...(winner.runsIn !== undefined ? { runsIn: winner.runsIn } : {}),
    ...(winner.sessionName !== undefined ? { sessionName: winner.sessionName } : {}),
    ...(winner.feature !== undefined ? { feature: winner.feature } : {}),
    ...(winner.roleMissing === true ? { roleMissing: true as const } : {}),
    ...(winner.role?.quick === true ? { quick: true as const } : {}),
    ...(winner.topic !== undefined ? { topic: winner.topic } : {}),
    ...(winner.device !== undefined ? { device: winner.device } : {}),
    ...cloudFacts(winner),
    ...(winner.pullRequest !== undefined ? { pullRequest: winner.pullRequest } : {}),
    ...(winner.pullRequests !== undefined ? { pullRequests: winner.pullRequests } : {}),
    ...(places !== undefined ? { places } : {}),
  };
}

/**
 * Replays events in arrival order, applies quiet periods at `clock.now()`, and returns one
 * displayed state per roster agent, in roster order. Cloud work counts toward the roster agent it names.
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
export function agentStatesFrom(
  engine: EngineState,
  clock: Clock,
  roster: Roster,
  featureNames: ReadonlyMap<string, string> = NO_NAMES,
): AgentDisplayState[] {
  const agents = roster.agents();
  const { sessionsByAgent, extras } = groupSessions(engine, clock, roster, featureNames);
  const startedBy = openHandOffs([...sessionsByAgent.values()].flat());
  const team = agents.map((agent) => displayFor(agent, sessionsByAgent.get(agent.id) ?? [], startedBy));
  const extraTeam = [...extras.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, extra]) => ({
      ...displayFor({ id, scheduled: false }, sessionsByAgent.get(id) ?? [], startedBy),
      extra,
    }));
  return [...team, ...extraTeam];
}

const NO_NAMES: ReadonlyMap<string, string> = new Map();

/** Live sessions grouped by the teammate they sit with, and the extra teammates that are there right now. */
function groupSessions(
  engine: EngineState,
  clock: Clock,
  roster: Roster,
  featureNames: ReadonlyMap<string, string>,
) {
  const nowMs = clock.now().getTime();
  const sessionsByAgent = new Map<string, SessionState[]>();
  const extras = new Map<string, ExtraTeammate>();
  const seated = seatedSessionsFrom(engine, clock, roster, featureNames);
  // A thread that let go of its seat no longer shows at the desk when it would hide the work of whoever sits there
  // now (free-seat-when-turn-ends). Its row keeps its words.
  const freed = (s: SeatedSession) => s.session.seatEndsAt <= nowMs && s.session.state.state !== "done";
  const occupied = new Set(seated.filter((s) => !freed(s)).map((s) => s.agentId));
  for (const entry of seated) {
    const { agentId, session, extra } = entry;
    if (entry.unseated === true) continue;
    // An extra teammate is there only while their thread is: a thread that let go of its seat has already let them go.
    if (extra !== undefined) {
      if (session.seatEndsAt <= nowMs) continue;
      extras.set(agentId, extra);
    }
    if (freed(entry) && (session.state.runsIn === "cloud" || occupied.has(agentId))) continue;
    const list = sessionsByAgent.get(agentId) ?? [];
    list.push(session.state);
    sessionsByAgent.set(agentId, list);
  }
  return { sessionsByAgent, extras };
}

/**
 * The session each teammate's card is about (the one that decided its status), so the owner can name its feature
 * from the card (work-pipeline).
 */
export function deciderSessions(engine: EngineState, clock: Clock, roster: Roster): Map<string, string> {
  const { sessionsByAgent } = groupSessions(engine, clock, roster, NO_NAMES);
  const out = new Map<string, string>();
  for (const [agentId, sessions] of sessionsByAgent) {
    const [winner] = [...sessions].sort(comparePriority);
    if (winner !== undefined) out.set(agentId, winner.sessionId);
  }
  return out;
}

/** One session as the office shows it: on its teammate, with its quiet period applied. */
export interface SeatedSession {
  readonly agentId: string;
  readonly session: {
    readonly state: SessionState;
    /** When the row stops being live (unchanged rule). */
    readonly endsAt: number;
    /** When the thread lets go of its teammate or extra (free-seat-when-turn-ends). */
    readonly seatEndsAt: number;
  };
  readonly extra?: ExtraTeammate;
  /** The thread finished while still in line, so it never sat down: it has a row but no desk. */
  readonly unseated?: true;
}

/**
 * Every live session on the teammate it sits with, shared by the team list and the feature board so both always
 * agree on who works on what. A feature name the owner gave a session counts when its branch gave none.
 */
export function seatedSessionsFrom(
  engine: EngineState,
  clock: Clock,
  roster: Roster,
  featureNames: ReadonlyMap<string, string> = NO_NAMES,
): SeatedSession[] {
  const nowMs = clock.now().getTime();
  const agents = roster.agents();
  const main = mainAgentOf(agents);
  const seats = seatsOf(engine, agents, roster.threadOrder?.(), main, roster.maxExtras?.());
  const out: SeatedSession[] = [];
  for (const [key, shown] of engine.sessions.entries()) {
    const named = shown.feature === undefined ? featureNames.get(shown.sessionId) : undefined;
    const raw = named === undefined ? shown : { ...shown, feature: named };
    // The project chat is not a work thread: it holds no teammate and asks for no role (it has a row of its own).
    if (raw.chat === true) continue;
    // A cloud session silent for 30 minutes stops counting (spec: "Gone quiet").
    if (raw.runsIn === "cloud" && nowMs - raw.lastEventAt >= CLOUD_QUIET_MS) continue;
    // A thread gets its own teammate; one from an older cloud reporter with no seat is the main agent's (Sam's).
    const seat = seats.get(key);
    // A thread still waiting for a teammate or a hire slot sits at no desk (see `waitingThreads`).
    const inLine = seat !== undefined && isWaiting(seat, nowMs);
    if (inLine && seatEnd(raw) > nowMs) continue;
    // A thread that finished while still in line never sat down: it keeps its row (no vanishing) but has no desk.
    const unseated = inLine && seat.agentId === "";
    const agentId =
      (unseated ? (seat.skill !== undefined && seat.skill !== "" ? seat.skill : main) : seat?.agentId) ??
      (isCloudCrew(raw.agentId) ? main : raw.agentId);
    if (agentId === undefined) continue;
    out.push({
      agentId,
      session: {
        state: {
          ...withQuietPeriod({ ...raw, agentId }, nowMs),
          ...(seat !== undefined && raw.role === undefined && raw.delegated !== true
            ? { roleMissing: true as const }
            : {}),
        },
        endsAt: shownUntil(raw),
        seatEndsAt: seatEnd(raw),
      },
      ...(seat?.extra !== undefined ? { extra: seat.extra } : {}),
      ...(unseated ? { unseated: true as const } : {}),
    });
  }
  return out;
}

/** The project's own chat sessions that are still open, oldest first (fix-thread-names-and-status). */
export function chatSessionsFrom(engine: EngineState, clock: Clock): SessionState[] {
  const nowMs = clock.now().getTime();
  return [...engine.sessions.values()]
    .filter((s) => s.chat === true && s.state !== "done" && shownUntil(s) > nowMs)
    .sort((a, b) => a.sessionSince - b.sessionSince || a.sessionId.localeCompare(b.sessionId));
}

/** True while a thread's latest phase has not yet sat down (it started waiting and the seat opens later). */
function isWaiting(seat: Seat, nowMs: number): boolean {
  return seat.from > nowMs;
}

/** A thread waiting for a skill nobody has free, still running (seat-threads-by-role). */
export interface WaitingThread {
  readonly sessionId: string;
  readonly project: string;
  readonly sessionName?: string;
  /** The branch it works on, to name a thread that was never named. */
  readonly branch?: string;
  /** The skill it waits for: a teammate role id such as "builder". */
  readonly skill: string;
  /** When it started waiting, in milliseconds since the epoch. */
  readonly since: number;
  /** When its latest note arrived, so a thread that went quiet in line can be archived (cleanup-gaps). */
  readonly lastHeardAt?: number;
  /** Where it runs, when the office knows. */
  readonly runsIn?: RunsIn;
  /**
   * What its own notes say it is doing (show-working-threads-without-desk). Being in line never changes it: a thread
   * in line keeps working, so the row can say so. Absent from a record made before these facts were kept.
   */
  readonly state?: WorkState;
  readonly tool?: string;
  readonly statusLine?: string;
  /** The model it reported; absent when it has not reported one (never guessed). */
  readonly model?: string;
  /** True once it did more than start: only a thread that has done no work yet is "waiting". */
  readonly worked?: true;
}

/** Whether a session did more than start: any note after its first, or a state beyond the first note's. */
const hasWorked = (session: SessionState): boolean =>
  session.state !== "idle" || session.lastEventAt > session.sessionSince;

/** The threads waiting for a teammate right now, oldest first, from an engine state built note by note. */
export function waitingFrom(engine: EngineState, clock: Clock, roster: Roster): WaitingThread[] {
  const nowMs = clock.now().getTime();
  const agents = roster.agents();
  const seats = seatsOf(engine, agents, roster.threadOrder?.(), mainAgentOf(agents), roster.maxExtras?.());
  const out: WaitingThread[] = [];
  for (const [key, session] of engine.sessions.entries()) {
    const seat = seats.get(key);
    if (seat === undefined || !isWaiting(seat, nowMs) || seatEnd(session) <= nowMs) continue;
    out.push({
      sessionId: session.sessionId,
      project: session.project,
      ...(session.sessionName !== undefined ? { sessionName: session.sessionName } : {}),
      ...(session.branch !== undefined ? { branch: session.branch } : {}),
      skill: seat.skill ?? "",
      since: seat.waitedSince ?? session.sessionSince,
      lastHeardAt: session.lastEventAt,
      ...(session.runsIn !== undefined ? { runsIn: session.runsIn } : {}),
      state: session.state,
      ...(session.tool !== undefined ? { tool: session.tool } : {}),
      ...(session.statusLine !== undefined ? { statusLine: session.statusLine } : {}),
      ...(session.model !== undefined ? { model: session.model } : {}),
      ...(hasWorked(session) ? { worked: true as const } : {}),
    });
  }
  return out.sort((a, b) => a.since - b.since || a.sessionId.localeCompare(b.sessionId));
}

/** The same answer from a list of notes, for tests and replays. */
export function waitingThreads(events: Iterable<AgentEvent>, clock: Clock, roster: Roster): WaitingThread[] {
  let engine = emptyEngineState();
  for (const event of events) engine = applyEvent(engine, event);
  return waitingFrom(engine, clock, roster);
}

/**
 * When a session stops being shown as live on its row: when it ends, 30 quiet minutes after its last note, never
 * while it waits for you on your own computer. Rows keep this rule; the seat has its own (`seatEnd`), so a thread
 * that lets go of its seat keeps its row and its words.
 */
function shownUntil(session: SessionState): number {
  if (session.state === "blocked" && session.runsIn !== "cloud") return Number.POSITIVE_INFINITY;
  if (session.state === "done") return session.lastEventAt;
  return session.lastEventAt + SEAT_QUIET_MS;
}

/** The regular team for Claude threads: the roster's main session and its Claude Code helpers, in the owner's order. */
export function claudePool(agents: readonly RosterAgent[], order?: readonly string[]): string[] {
  const ids = agents
    .filter((agent) => agent.kind === "main-session" || agent.kind === "claude-code-subagent")
    .map((agent) => agent.id);
  if (order === undefined || order.length === 0) return ids;
  const wanted = order.filter((id) => ids.includes(id));
  return [...wanted, ...ids.filter((id) => !wanted.includes(id))];
}

/**
 * Who takes work whose kind nobody can tell (seat-threads-by-role): the main session's teammate (Sam), plus
 * whoever the owner lists in `thread_order`, in her order. Anyone else is never given work that does not fit.
 */
export function unknownWorkPool(
  agents: readonly RosterAgent[],
  order: readonly string[] | undefined,
  main: string | undefined,
): string[] {
  const regular = new Set(claudePool(agents));
  const named = (order ?? []).filter((id) => regular.has(id));
  if (named.length > 0) return named;
  return main !== undefined && regular.has(main) ? [main] : [];
}

/** Every main-session thread's teammate, worked out from all the sessions (see `seatThreads`). */
function seatsOf(
  engine: EngineState,
  agents: readonly RosterAgent[],
  order: readonly string[] | undefined,
  main: string | undefined,
  maxExtras?: number,
): Map<string, Seat> {
  if (main === undefined && !agents.some((agent) => outsideToolOf(agent.kind) !== undefined))
    return new Map();
  const pool = claudePool(agents, order);
  const unknown = unknownWorkPool(agents, order, main);
  // Each outside tool (Codex) seats its own sessions from its own regular teammate, by the same rule.
  const tools = new Map(
    agents
      .filter((agent) => outsideToolOf(agent.kind) !== undefined)
      .map((agent) => [agent.id, agent.kind] as const),
  );
  const inputs: SeatingInput[] = [];
  for (const raw of engine.sessions.values()) {
    const toolKind = tools.get(raw.agentId);
    // The project chat is not a work thread: it takes no seat.
    if (raw.chat === true) continue;
    if (toolKind === undefined && raw.agentId !== main && !isCloudCrew(raw.agentId)) continue;
    inputs.push({
      key: sessionKey(raw),
      sessionId: raw.sessionId,
      start: raw.seatSince ?? raw.sessionSince,
      end: seatEnd(raw),
      skill: raw.role?.skill,
      pool: toolKind === undefined ? pool : [raw.agentId],
      unknown: toolKind === undefined ? unknown : [raw.agentId],
      ...(toolKind !== undefined ? { memberKind: toolKind } : {}),
    });
  }
  // An extra never takes the name of a regular teammate or a hire.
  const reservedNames = agents.flatMap((agent) => (agent.name === undefined ? [] : [agent.name]));
  return seatThreads(inputs, { reservedNames, ...(maxExtras === undefined ? {} : { maxExtras }) });
}
