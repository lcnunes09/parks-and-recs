import { ASKED_LINE } from "./asked-line.ts";
import { seatEnd } from "./seat-end.ts";
import type { AgentEvent, EventSource, PermissionMode, RunsIn, WorkKind } from "../events/index.ts";
import { roleOfKey, roleOfTitle, type ThreadRole } from "../work/thread-role.ts";
import { rememberPullRequest } from "../work/pull-request-lines.ts";
import { isAskingTool } from "./asking-tools.ts";
import { handOverOf } from "./hand-over-tools.ts";
import { projectOfSession } from "./project-label.ts";
import { isOvertakenByEnd, TRANSITIONS, type WorkState } from "./work-states.ts";

export interface SessionState {
  readonly agentId: string;
  readonly sessionId: string;
  readonly project: string;
  /** Which tool sent this session's latest note (add-antigravity-agent). */
  readonly source?: EventSource;
  /** The first project name the thread stated (report-project-name-for-every-thread); `project` already uses it. */
  readonly statedProject?: string;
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
  /** The role the thread named in its title (seat-threads-by-role); the first one it names sticks for its whole life. */
  readonly role?: ThreadRole;
  /** Set by seating only, never by a note: the thread is seated and named no role, so it sits at a holding place. */
  readonly roleMissing?: true;
  /** The library agent and version the thread said it followed; a claim by the thread, never checked (shared-agent-library). */
  readonly agent?: { readonly name: string; readonly version: number };
  /** The rules version the thread's computer last read (projects-fetch-rules-themselves); a claim, the newest wins. */
  readonly rulesVersion?: number;
  /** The feature (branch topic) the session works on (work-pipeline); like the kind, the first one sticks. */
  readonly feature?: string;
  /** The session's branch name; the newest one reported wins (fix-thread-names-and-status). */
  readonly branch?: string;
  /** Set once a note says the session is the project's own chat; it sticks for the whole session. */
  readonly chat?: true;
  /** Set once this session delegates work to a subagent; sticks for the whole session. */
  readonly delegated?: true;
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
  /** The pull request the session opened, as owner/repo#number; the newest one wins (show-me-opens-pr-or-thread). */
  readonly pullRequest?: string;
  /**
   * Every pull request the session reported, oldest first, at most five, no repeats (show-one-line-per-pull-request).
   * `pullRequest` is always the last of them.
   */
  readonly pullRequests?: readonly string[];
  /** The first words of the latest prompt, only when you switched the topic on. */
  readonly topic?: string;
  /** The first non-empty prompt topic seen in this session, kept sticky for fallback thread titles. */
  readonly firstTopic?: string;
  /** The permission mode from the latest note that had one (harness in the office). */
  readonly permissionMode?: PermissionMode;
  /** Roster helpers this session has started and not yet seen finish (open hand-offs). */
  readonly helpers?: readonly string[];
  /**
   * Set by the work layer only, never by a note: when the thread's work was over (its pull request merged or closed
   * with no news after it). The seat is let go from then on (free-seat-when-turn-ends).
   */
  readonly closedAt?: number;
  /**
   * When the thread's current stay at a desk began: its first note, or the first note after it had let go of its
   * seat (free-seat-when-turn-ends). A thread that speaks again counts its wait from here, not from its first note.
   */
  readonly seatSince?: number;
  /** True once this turn used an asking tool (decision card, question tool); lasts until the turn ends. */
  readonly askedThisTurn?: true;
}

export { ASKED_LINE };

/**
 * The turn-end rule (show-questions-in-needs-you): a turn that asked the owner a question and then ended is
 * waiting for her (blocked), not replied. Kept apart from `applyEvent` so the engine never names a tool.
 */
function afterTurnEnd(previous: SessionState | undefined, event: AgentEvent) {
  // A decision card stays open until the owner answers, even while the thread goes on working on its own pick
  // (cloud-question-missing-from-office). Only her next message, a new session or its end closes it.
  if (isOpenAsk(previous) && keepsAskOpen(event))
    return { state: "blocked" as const, statusLine: ASKED_LINE };
  // A thread that put a reply or a decision card in front of the owner has handed the turn over already, even if
  // the note that ends its turn never arrives (fix-thread-names-and-status).
  const handOver = event.type === "tool_finished" ? handOverOf(event.tool) : undefined;
  if (handOver !== undefined)
    return { state: handOver.state, statusLine: handOver.asks === true ? ASKED_LINE : undefined };
  if (event.type !== "reply_ready" || previous?.askedThisTurn !== true) return undefined;
  return { state: "blocked" as const, statusLine: event.label ?? ASKED_LINE };
}

/** A session that put a question in front of the owner and has not been answered yet. */
const isOpenAsk = (session: SessionState | undefined): boolean =>
  session?.state === "blocked" && session.askedThisTurn === true;

/** Notes that do not answer the question: the thread working on, or handing work to a helper. */
const keepsAskOpen = (event: AgentEvent): boolean =>
  ["tool_started", "tool_finished", "subagent_started", "subagent_finished"].includes(event.type);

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
function factsAfter(previous: SessionState | undefined, event: AgentEvent) {
  // The session's own latest answer says which model is answering now; a helper's log never speaks for its starter.
  const answering = event.usage?.part === "main" ? event.usage.latest : undefined;
  const model = answering ?? event.model ?? previous?.model;
  const runsIn = event.runsIn ?? previous?.runsIn;
  const kind = previous?.kind ?? event.workKind;
  const feature = previous?.feature ?? event.feature;
  const branch = event.branch ?? previous?.branch;
  const chat = previous?.chat === true || event.sessionKind === "chat";
  const delegated = previous?.delegated === true || event.type === "subagent_started";
  const reviewStartedAt = reviewTimes(previous, event).startedAt;
  const reviewEndedAt = reviewTimes(previous, event).endedAt;
  const sessionName = event.sessionName ?? previous?.sessionName;
  // The first role found sticks: the labelled line of the first message, else the title tag.
  const role = previous?.role ?? roleOfKey(event.role) ?? roleOfTitle(sessionName);
  const device = event.device ?? previous?.device;
  // The newest whole report wins; a name or a version alone was already dropped when the note was read.
  const agent =
    event.agentName !== undefined && event.agentVersion !== undefined
      ? { name: event.agentName, version: event.agentVersion }
      : previous?.agent;
  const rulesVersion = event.rulesVersion ?? previous?.rulesVersion;
  const cloudEnv = event.cloudEnv ?? previous?.cloudEnv;
  const startedFrom = event.startedFrom ?? previous?.startedFrom;
  const threadId = event.threadId ?? previous?.threadId;
  const pullRequest = event.pullRequest ?? previous?.pullRequest;
  const pullRequests =
    event.pullRequest === undefined
      ? previous?.pullRequests
      : // State carried over from before the list existed has only the single address: keep it as the first entry.
        rememberPullRequest(
          previous?.pullRequests ?? (previous?.pullRequest === undefined ? [] : [previous.pullRequest]),
          event.pullRequest,
        );
  // The topic belongs to one prompt: a new prompt replaces it, even with nothing.
  const topic = event.type === "prompt_received" ? event.topic : (event.topic ?? previous?.topic);
  // The first non-empty topic sticks for the whole session so a thread's fallback title never jumps to a follow-up.
  const firstTopic =
    previous?.firstTopic ?? (event.topic !== undefined && event.topic !== "" ? event.topic : undefined);
  const permissionMode = event.permissionMode ?? previous?.permissionMode;
  const helpers = helpersAfter(previous?.helpers, event);
  return {
    ...(permissionMode !== undefined ? { permissionMode } : {}),
    ...(helpers.length > 0 ? { helpers } : {}),
    ...(model !== undefined ? { model } : {}),
    ...(runsIn !== undefined ? { runsIn } : {}),
    ...(kind !== undefined ? { kind } : {}),
    ...(role !== undefined ? { role } : {}),
    ...(feature !== undefined ? { feature } : {}),
    ...(agent !== undefined ? { agent } : {}),
    ...(rulesVersion !== undefined ? { rulesVersion } : {}),
    ...(branch !== undefined ? { branch } : {}),
    ...(chat ? { chat: true as const } : {}),
    ...(delegated ? { delegated: true as const } : {}),
    ...(reviewStartedAt !== undefined ? { reviewStartedAt } : {}),
    ...(reviewEndedAt !== undefined ? { reviewEndedAt } : {}),
    ...(sessionName !== undefined ? { sessionName } : {}),
    ...(device !== undefined ? { device } : {}),
    ...(cloudEnv !== undefined ? { cloudEnv } : {}),
    ...(startedFrom !== undefined ? { startedFrom } : {}),
    ...(threadId !== undefined ? { threadId } : {}),
    ...(pullRequest !== undefined ? { pullRequest } : {}),
    ...(pullRequests !== undefined ? { pullRequests } : {}),
    ...(topic !== undefined ? { topic } : {}),
    ...(firstTopic !== undefined ? { firstTopic } : {}),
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

/** Computes the updated session state for one event, or returns undefined if the event is stale/overtaken. */
function nextSessionFor(previous: SessionState | undefined, event: AgentEvent): SessionState | undefined {
  const occurredAt = Date.parse(event.occurredAt);
  if (previous && occurredAt < previous.lastEventAt) return undefined;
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
    return undefined;
  }

  const statedProject = previous?.statedProject ?? event.projectName;
  const ended = afterTurnEnd(previous, event);
  const state = ended?.state ?? TRANSITIONS[event.type];
  const sameState = previous?.state === state;
  // A new note's status line wins; otherwise the line lasts as long as the state does.
  const statusLine = ended?.statusLine ?? event.label ?? (sameState ? previous.statusLine : undefined);
  const next: SessionState = {
    agentId: event.agentId,
    sessionId: event.sessionId,
    project: projectOfSession(event.project, statedProject),
    source: event.source,
    ...(statedProject !== undefined ? { statedProject } : {}),
    state,
    lastEventAt: occurredAt,
    stateSince: sameState ? previous.stateSince : occurredAt,
    sessionSince: previous?.sessionSince ?? occurredAt,
    ...factsAfter(previous, event),
    ...(askedAfter(previous, event) ? { askedThisTurn: true as const } : {}),
    ...(holdsTool(state) && ended === undefined && event.tool !== undefined ? { tool: event.tool } : {}),
    ...(statusLine !== undefined ? { statusLine } : {}),
  };
  // A note after the seat was let go starts a new stay: the thread takes a seat again, or joins the back of the line.
  const seatSince =
    previous !== undefined && seatEnd(previous) < occurredAt ? occurredAt : previous?.seatSince;
  return seatSince === undefined ? next : { ...next, seatSince };
}

/**
 * Applies one event directly into the caller's own mutable collections in O(1) time.
 * Use this for server-side replay and live ingestion so `seenEventIds` is never cloned per event.
 * Returns `true` when a session changed, `false` when the event was duplicate or stale.
 */
export function applyEventInPlace(
  sessions: Map<string, SessionState>,
  seenEventIds: Set<string>,
  event: AgentEvent,
): boolean {
  if (seenEventIds.has(event.eventId)) return false;
  seenEventIds.add(event.eventId);
  const key = sessionKey(event);
  const withSeat = nextSessionFor(sessions.get(key), event);
  if (withSeat === undefined) return false;
  sessions.set(key, withSeat);
  return true;
}

/**
 * Applies many validated events in O(N) time while keeping `current` immutable: clones the session map and
 * seen-id set once, applies the batch in place, and returns the new state.
 */
export function applyEvents(current: EngineState, events: Iterable<AgentEvent>): EngineState {
  const sessions = new Map(current.sessions);
  const seenEventIds = new Set(current.seenEventIds);
  for (const event of events) applyEventInPlace(sessions, seenEventIds, event);
  return { sessions, seenEventIds };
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
  const withSeat = nextSessionFor(current.sessions.get(key), event);
  if (withSeat === undefined) return { sessions: current.sessions, seenEventIds };
  return { sessions: new Map(current.sessions).set(key, withSeat), seenEventIds };
}
