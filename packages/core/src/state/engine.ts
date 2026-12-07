import type { AgentEvent, PermissionMode, RunsIn, WorkKind } from "../events/index.ts";
import { kindOfTitle, type ThreadKind } from "../work/thread-kind.ts";
import { isAskingTool } from "./asking-tools.ts";
import { isOvertakenByEnd, TRANSITIONS, type WorkState } from "./work-states.ts";

/** One phase of a thread: from `at` until the next phase, it is this kind of work. */
export interface ThreadPhase {
  readonly at: number;
  readonly kind: ThreadKind;
}

/**
 * The phases after one note. The kind a thread shows is its latest branch kind, else what its title says. The first
 * kind the office learns seats the thread from its start (not a hand-over); a later change starts a new phase.
 */
function phasesAfter(
  previous: SessionState | undefined,
  branchKind: WorkKind | undefined,
  sessionName: string | undefined,
  at: number,
  sessionSince: number,
): readonly ThreadPhase[] | undefined {
  const kind: ThreadKind | undefined = branchKind ?? kindOfTitle(sessionName);
  const phases = previous?.phases;
  if (kind === undefined) return phases;
  if (phases === undefined || phases.length === 0) return [{ at: sessionSince, kind }];
  return phases[phases.length - 1]?.kind === kind ? phases : [...phases, { at, kind }];
}

export interface SessionState {
  readonly agentId: string;
  readonly sessionId: string;
  readonly project: string;
  readonly state: WorkState;
  /** Only set while calling_tool, or while blocked at a gate for that tool. */
  readonly tool?: string;
  /** Time of the latest applied event, in milliseconds since the epoch. */
  readonly lastEventAt: number;
  /** When the current state started, in milliseconds since the epoch. */
  readonly stateSince: number;
  /** The agent's own one-line status, kept while the state lasts. */
  readonly statusLine?: string;
  /** When the session's first note arrived, in milliseconds since the epoch. */
  readonly sessionSince: number;
  /** Session facts (For you): the latest value each was given, kept for the whole session. */
  readonly model?: string;
  readonly runsIn?: RunsIn;
  /** The first kind of work the session's branch named (one-teammate-per-thread); it never changes after that. */
  readonly kind?: WorkKind;
  /** The kind the session's branch named most recently (seat-threads-by-role); a later branch replaces it. */
  readonly branchKind?: WorkKind;
  /**
   * The phases the thread has been through, oldest first: the first starts when the thread did, and a new one is
   * added only when what the branch (or, before any branch kind, the title) says changes. Absent until a kind is known.
   */
  readonly phases?: readonly ThreadPhase[];
  /** Set by seating only, never by a note: the teammates who had this thread before its current one, in order. */
  readonly earlierTeammates?: readonly string[];
  /** The feature (branch topic) the session works on (work-pipeline); like the kind, the first one sticks. */
  readonly feature?: string;
  /** When this session last handed work to the reviewer, and when that hand-off last ended (work-pipeline). */
  readonly reviewStartedAt?: number;
  readonly reviewEndedAt?: number;
  readonly sessionName?: string;
  /** Which of your computers the session runs on, when it came from another one (one-office). */
  readonly device?: string;
  /** Where a cloud request came from: the environment's name and the start code (cloud sessions only). */
  readonly cloudEnv?: string;
  readonly startedFrom?: string;
  readonly threadId?: string;
  /** The first words of the latest prompt, only when you switched the topic on. */
  readonly topic?: string;
  /** The permission mode from the latest note that had one (harness in the office). */
  readonly permissionMode?: PermissionMode;
  /** Roster helpers this session has started and not yet seen finish (open hand-offs). */
  readonly helpers?: readonly string[];
  /** True once this turn used an asking tool (decision card, question tool); lasts until the turn ends. */
  readonly askedThisTurn?: true;
}

/** The status line of a turn that ended on a question for the owner. */
export const ASKED_LINE = "Asked you a question";

/**
 * The turn-end rule (show-questions-in-needs-you): a turn that asked the owner a question and then ended is
 * waiting for her (blocked), not replied. Kept apart from `applyEvent` so the engine never names a tool.
 */
function afterTurnEnd(previous: SessionState | undefined, event: AgentEvent) {
  if (event.type !== "reply_ready" || previous?.askedThisTurn !== true) return undefined;
  return { state: "blocked" as const, statusLine: event.label ?? ASKED_LINE };
}

/** Whether the question flag is set after one note: set by an asking tool, cleared when a new turn or session starts. */
function askedAfter(previous: SessionState | undefined, event: AgentEvent): boolean {
  if (event.type === "tool_started" && isAskingTool(event.tool)) return true;
  if (["prompt_received", "session_started", "session_finished", "reply_ready"].includes(event.type))
    return false;
  return previous?.askedThisTurn === true;
}

/** Open hand-offs after one note: a named helper joins on `subagent_started` and leaves on `subagent_finished`. */
function helpersAfter(previous: readonly string[] = [], event: AgentEvent): readonly string[] {
  const { helper } = event;
  if (helper === undefined) return previous;
  if (event.type === "subagent_started") return previous.includes(helper) ? previous : [...previous, helper];
  if (event.type === "subagent_finished") return previous.filter((h) => h !== helper);
  return previous;
}

/** The roster helper whose work makes a feature "in Review" (work-pipeline). */
export const REVIEWER = "reviewer";

/** When the reviewer was last handed work in this session, and when that hand-off last ended. */
function reviewTimes(previous: SessionState | undefined, event: AgentEvent) {
  const at = Date.parse(event.occurredAt);
  const mine = event.helper === REVIEWER;
  return {
    startedAt: mine && event.type === "subagent_started" ? at : previous?.reviewStartedAt,
    endedAt: mine && event.type === "subagent_finished" ? at : previous?.reviewEndedAt,
  };
}

/** The session facts after one note: a fact the note does not mention keeps its earlier value. */
function factsAfter(previous: SessionState | undefined, event: AgentEvent, sessionSince: number) {
  const model = event.model ?? previous?.model;
  const runsIn = event.runsIn ?? previous?.runsIn;
  const kind = previous?.kind ?? event.workKind;
  const feature = previous?.feature ?? event.feature;
  const reviewStartedAt = reviewTimes(previous, event).startedAt;
  const reviewEndedAt = reviewTimes(previous, event).endedAt;
  const sessionName = event.sessionName ?? previous?.sessionName;
  const branchKind = event.workKind ?? previous?.branchKind;
  const phases = phasesAfter(previous, branchKind, sessionName, Date.parse(event.occurredAt), sessionSince);
  const device = event.device ?? previous?.device;
  const cloudEnv = event.cloudEnv ?? previous?.cloudEnv;
  const startedFrom = event.startedFrom ?? previous?.startedFrom;
  const threadId = event.threadId ?? previous?.threadId;
  // The topic belongs to one prompt: a new prompt replaces it, even with nothing.
  const topic = event.type === "prompt_received" ? event.topic : (event.topic ?? previous?.topic);
  const permissionMode = event.permissionMode ?? previous?.permissionMode;
  const helpers = helpersAfter(previous?.helpers, event);
  return {
    ...(permissionMode !== undefined ? { permissionMode } : {}),
    ...(helpers.length > 0 ? { helpers } : {}),
    ...(model !== undefined ? { model } : {}),
    ...(runsIn !== undefined ? { runsIn } : {}),
    ...(kind !== undefined ? { kind } : {}),
    ...(branchKind !== undefined ? { branchKind } : {}),
    ...(phases !== undefined ? { phases } : {}),
    ...(feature !== undefined ? { feature } : {}),
    ...(reviewStartedAt !== undefined ? { reviewStartedAt } : {}),
    ...(reviewEndedAt !== undefined ? { reviewEndedAt } : {}),
    ...(sessionName !== undefined ? { sessionName } : {}),
    ...(device !== undefined ? { device } : {}),
    ...(cloudEnv !== undefined ? { cloudEnv } : {}),
    ...(startedFrom !== undefined ? { startedFrom } : {}),
    ...(threadId !== undefined ? { threadId } : {}),
    ...(topic !== undefined ? { topic } : {}),
  };
}

/** The states that name a tool: using it, or waiting for your OK to use it (a gate). */
const holdsTool = (state: WorkState): boolean => state === "calling_tool" || state === "blocked";

/** Immutable snapshot of everything the engine has applied so far. */
export interface EngineState {
  readonly sessions: ReadonlyMap<string, SessionState>;
  readonly seenEventIds: ReadonlySet<string>;
}

export function emptyEngineState(): EngineState {
  return { sessions: new Map(), seenEventIds: new Set() };
}

/** Sessions are keyed per agent, so two agents can never clash on a session id. */
export function sessionKey(event: Pick<AgentEvent, "agentId" | "sessionId">): string {
  return JSON.stringify([event.agentId, event.sessionId]);
}

/**
 * Applies one validated event and returns a new state; the input is never modified (pure).
 * - A duplicate event id returns the very same state object (nothing changed).
 * - An event older than the session's latest event is remembered but does not rewind it.
 * - A note from the middle of a turn with the very same moment as an end (Replied, done) does not undo the end.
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
  // Notes sent together at the end of a turn can arrive in either order: the end keeps its place.
  if (
    previous &&
    isOvertakenByEnd(
      // A turn that ended on a question counts as ended too: a late middle note must not undo it.
      previous.state === "blocked" && previous.statusLine === ASKED_LINE ? "replied" : previous.state,
      previous.lastEventAt,
      event.type,
      occurredAt,
    )
  ) {
    return { sessions: current.sessions, seenEventIds };
  }

  const ended = afterTurnEnd(previous, event);
  const state = ended?.state ?? TRANSITIONS[event.type];
  const sameState = previous?.state === state;
  // A new note's status line wins; otherwise the line lasts as long as the state does.
  const statusLine = ended?.statusLine ?? event.label ?? (sameState ? previous.statusLine : undefined);
  const next: SessionState = {
    agentId: event.agentId,
    sessionId: event.sessionId,
    project: event.project,
    state,
    lastEventAt: occurredAt,
    stateSince: sameState ? previous.stateSince : occurredAt,
    sessionSince: previous?.sessionSince ?? occurredAt,
    ...factsAfter(previous, event, previous?.sessionSince ?? occurredAt),
    ...(askedAfter(previous, event) ? { askedThisTurn: true as const } : {}),
    ...(holdsTool(state) && event.tool !== undefined ? { tool: event.tool } : {}),
    ...(statusLine !== undefined ? { statusLine } : {}),
  };
  return { sessions: new Map(current.sessions).set(key, next), seenEventIds };
}
