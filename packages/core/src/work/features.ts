import type { AgentEvent } from "../events/index.ts";
import {
  applyEvent,
  chatSessionsFrom,
  emptyEngineState,
  seatedSessionsFrom,
  type Clock,
  type EngineState,
  type Roster,
  type SessionState,
} from "../state/index.ts";
import { chainOf, KIND_TO_STAGE, nextStage, ROLE_TO_STAGE, STAGES, type Stage } from "./stages.ts";
import { waitingWords, type WaitingWords } from "./waiting-words.ts";
import { titleWithoutRole } from "./thread-role.ts";
import {
  pullRequestOnBranch,
  pullRequestToShow,
  pullRequestKey,
  type PullRequestRecord,
} from "./pull-requests.ts";
import { knownPullRequests, newestFirst, pullRequestsOnBranch } from "./pull-request-lines.ts";
import { tiePublishes, type NewerAsk, type PublishRecord, type ReleaseTie } from "./release-publish.ts";

/** The owner's tap that a stage of a feature is approved. Recorded by the office, never inferred from a note. */
export interface FeatureApproval {
  readonly project: string;
  readonly feature: string;
  readonly stage: Stage;
  /** When she tapped, in milliseconds since the epoch. */
  readonly at: number;
}

/** One step of a row: its chain has up to six. */
export interface FeatureStep {
  readonly stage: Stage;
  /** Whether work was ever seen in this stage. */
  readonly seen: boolean;
  /** The teammate who worked here most recently, when work was seen. */
  readonly teammate?: string;
  /** The model of the thread that did it. */
  readonly model?: string;
  /** The thread that did it, so the row can link to it. */
  readonly threadId?: string;
  /** That thread's title as the app shows it, without the role tag (clear-quiet-leftover-rows). */
  readonly title?: string;
  /** The pull request that thread opened ("owner/repo#12"), so the row can link to it. */
  readonly pullRequest?: string;
  /**
   * A pull request found by the thread's branch when its notes named none. It only shows on the row and settles it
   * in the Archive; it never approves a step or hides the Approve tap, because the thread did not report it.
   */
  readonly branchPullRequest?: string;
  /**
   * Every pull request this step's thread reported, and those on its own branch, newest first (display only: the
   * approval rules keep reading `pullRequest`). show-one-line-per-pull-request.
   */
  readonly pullRequests?: readonly string[];
  /** Whether someone is working here right now. */
  readonly working: boolean;
  /** The Ship step only: its release was published, so the step is finished. */
  readonly done?: true;
}

/** A feature of a project, where it is and what it waits for. */
/** What one thread is doing, from its own notes only (never its teammate's other threads). */
export interface ThreadLive {
  readonly state: SessionState["state"];
  readonly tool?: string;
  readonly statusLine?: string;
  readonly runsIn?: NonNullable<SessionState["runsIn"]>;
  /** The library agent and version the thread reported (shared-agent-library): a claim, shown as "reported". */
  readonly agent?: NonNullable<SessionState["agent"]>;
  /** When the thread's latest note arrived, in milliseconds since the epoch. */
  readonly lastEventAt: number;
}

/** The facts of one session that a row needs to say what its thread does and asks. */
const liveOf = (state: SessionState): ThreadLive => ({
  state: state.state,
  ...(state.tool !== undefined ? { tool: state.tool } : {}),
  ...(state.statusLine !== undefined ? { statusLine: state.statusLine } : {}),
  ...(state.runsIn !== undefined ? { runsIn: state.runsIn } : {}),
  ...(state.agent !== undefined ? { agent: state.agent } : {}),
  lastEventAt: state.lastEventAt,
});

export interface FeatureView {
  readonly project: string;
  readonly name: string;
  /** Where work was last seen; absent when only the owner's naming says it exists and no stage was seen. */
  readonly stage?: Stage;
  readonly steps: readonly FeatureStep[];
  /** The teammates working on it right now (agent ids). */
  readonly working: readonly string[];
  /** The teammate holding the current step while its thread is open; absent between steps. */
  readonly holder?: string;
  /** The thread of the current step, for the row's link. */
  readonly threadId?: string;
  /** The title of the current step's thread (the last step's between steps), without the role tag; absent when unknown. */
  readonly title?: string;
  /** The session of the holder's thread: its asks and its activity belong to this thread, not to the teammate. */
  readonly sessionId?: string;
  /** What the holder's thread is doing, from its own notes. */
  readonly live?: ThreadLive;
  /** The pull request of the current step, for the row's link. */
  readonly pullRequest?: string;
  /** Every pull request any thread of the row reported or has on its own branch, newest first. */
  readonly pullRequests?: readonly string[];
  /**
   * Whether the owner may tap Approve on the step that waits for her. Only a step with no pull request (a prototype)
   * can be approved by a tap; one with a pull request is approved by its merge. Absent when no step waits.
   */
  readonly canApprove?: boolean;
  /** Between two steps: the stage whose teammate the row waits for ("Waiting for a Reviewer"). */
  readonly waitingFor?: Stage;
  /** The stage whose work is finished and waits for the owner's approval. */
  readonly waiting?: Stage;
  /** The stage that is approved to start and has nobody on it yet. */
  readonly readyFor?: Stage;
  /** When work was last seen on the feature, in milliseconds since the epoch. */
  readonly lastSeenAt: number;
  /** The release this row asked for was published (finish-release-row-when-published). */
  readonly published?: { readonly version: string; readonly at: number; readonly link?: string };
}

/** One piece of work seen on a feature. */
interface Sighting {
  readonly stage: Stage;
  readonly at: number;
  readonly teammate: string;
  readonly active: boolean;
  readonly model?: string;
  readonly threadId?: string;
  readonly title?: string;
  readonly sessionId?: string;
  /** When the thread began, in milliseconds since the epoch. */
  readonly since?: number;
  readonly live?: ThreadLive;
  readonly pullRequest?: string;
  readonly branchPullRequest?: string;
  readonly pullRequests?: readonly string[];
  /** Set for a quick fix's thread: it decides the row's chain. */
  readonly quick?: true;
}

/**
 * What a session shows about its feature: the stage of its role (or, with no role, of its branch), and the review it
 * asked for, if any.
 */
function sightingsOf(
  session: SessionState,
  teammate: string,
  endsAt: number,
  nowMs: number,
  records: readonly PullRequestRecord[],
): readonly Sighting[] {
  // The thread's own report decides approvals; a pull request found only by its branch is for display (see FeatureStep).
  const pullRequest =
    session.pullRequest === undefined
      ? undefined
      : pullRequestToShow(session.pullRequest, session.branch, records);
  const branchPullRequest =
    session.pullRequest === undefined && session.branch !== undefined
      ? pullRequestOnBranch(session.branch, records)
      : undefined;
  const reported = session.pullRequests ?? (session.pullRequest === undefined ? [] : [session.pullRequest]);
  const onBranch = session.branch === undefined ? [] : pullRequestsOnBranch(session.branch, records);
  const pullRequests = knownPullRequests(reported, onBranch);
  const out: Sighting[] = [];
  const realTitle = nonEmpty(titleWithoutRole(session.sessionName));
  const stage =
    session.role !== undefined
      ? ROLE_TO_STAGE.get(session.role.skill)
      : session.kind === undefined
        ? undefined
        : KIND_TO_STAGE.get(session.kind);
  const reviewed = session.reviewStartedAt;
  if (stage !== undefined) {
    // Once the thread hands work to the reviewer, its later notes are the review's, not more of the branch's stage.
    const at = reviewed === undefined ? session.lastEventAt : reviewed - 1;
    out.push({
      stage,
      at,
      teammate,
      active: reviewed === undefined && endsAt > nowMs,
      ...(session.model !== undefined ? { model: session.model } : {}),
      ...(session.threadId !== undefined ? { threadId: session.threadId } : {}),
      ...(realTitle !== undefined ? { title: realTitle } : {}),
      sessionId: session.sessionId,
      since: session.sessionSince,
      live: liveOf(session),
      ...(pullRequest !== undefined ? { pullRequest } : {}),
      ...(branchPullRequest !== undefined ? { branchPullRequest } : {}),
      ...(pullRequests.length > 0 ? { pullRequests } : {}),
      ...(session.role?.quick === true ? { quick: true as const } : {}),
    });
  }
  if (reviewed !== undefined) {
    const open = (session.helpers ?? []).includes("reviewer");
    out.push({
      stage: "review",
      at: open ? session.lastEventAt : (session.reviewEndedAt ?? reviewed),
      teammate: "reviewer",
      active: open,
    });
  }
  return out;
}

const nonEmpty = (text: string | undefined): string | undefined =>
  text === undefined || text.trim() === "" ? undefined : text;

/** The latest sighting in a stage (ties go to the teammate id, so the answer never depends on arrival order). */
const latest = (list: readonly Sighting[]): Sighting | undefined =>
  [...list].sort((a, b) => b.at - a.at || a.teammate.localeCompare(b.teammate))[0];

/**
 * The step the stage track shows: the step of the newest open pull request that a step reported, but never an earlier
 * step than the one the work is at (a fix opened after the build merged sits under the build). It never reads a
 * status, only whether a pull request is open (show-one-line-per-pull-request).
 */
function trackStage(current: Stage, steps: readonly FeatureStep[], open: ReadonlySet<string>): Stage {
  let newest: { readonly number: number; readonly stage: Stage } | undefined;
  for (const step of steps) {
    for (const ref of step.pullRequests ?? []) {
      if (!open.has(ref.toLowerCase())) continue;
      const number = Number(ref.slice(ref.lastIndexOf("#") + 1));
      if (newest === undefined || number > newest.number) newest = { number, stage: step.stage };
    }
  }
  if (newest === undefined) return current;
  return STAGES.indexOf(newest.stage) > STAGES.indexOf(current) ? newest.stage : current;
}

/**
 * Folds every feature's sightings into a view. Pure: the same notes, approvals and time give the same board.
 * The stage is where work was last seen; "waiting" and "ready for" follow from the owner's taps only.
 */
function viewOf(
  project: string,
  name: string,
  sightings: readonly Sighting[],
  workers: readonly string[],
  approvals: readonly FeatureApproval[],
  lastSeenAt: number,
  merged: ReadonlySet<string>,
  open: ReadonlySet<string> = new Set(),
): FeatureView {
  const inStage = (stage: Stage) => sightings.filter((s) => s.stage === stage);
  const allOf = (list: readonly Sighting[]) =>
    knownPullRequests(
      list.flatMap((s) => s.pullRequests ?? []),
      [],
    );
  // The row's chain: a quick fix runs Build, Review and Ship; anything else runs Spec to Ship, plus Design once seen.
  const chain = chainOf({
    quick: sightings.some((s) => s.quick === true),
    designed: inStage("design").length > 0,
  });
  const steps: FeatureStep[] = STAGES.filter(
    (stage) => chain.includes(stage) || inStage(stage).length > 0,
  ).map((stage) => {
    const here = inStage(stage);
    const last = latest(here);
    return {
      stage,
      seen: here.length > 0,
      ...(last !== undefined ? { teammate: last.teammate } : {}),
      ...(last?.model !== undefined ? { model: last.model } : {}),
      ...(last?.threadId !== undefined ? { threadId: last.threadId } : {}),
      ...(last?.title !== undefined ? { title: last.title } : {}),
      ...(last?.pullRequest !== undefined ? { pullRequest: last.pullRequest } : {}),
      ...(last?.branchPullRequest !== undefined ? { branchPullRequest: last.branchPullRequest } : {}),
      ...(here.length > 0 && allOf(here).length > 0 ? { pullRequests: allOf(here) } : {}),
      working: here.some((s) => s.active),
    };
  });

  // The stage is the one worked in most recently; a tie goes to the later stage.
  const current = [...sightings].sort(
    (a, b) => b.at - a.at || STAGES.indexOf(b.stage) - STAGES.indexOf(a.stage),
  )[0]?.stage;
  const everyPullRequest = newestFirst(steps.flatMap((step) => step.pullRequests ?? []));
  const base = {
    project,
    name,
    steps,
    working: workers,
    lastSeenAt,
    ...(everyPullRequest.length > 0 ? { pullRequests: everyPullRequest } : {}),
  };
  if (current === undefined) return base;

  const finished = (stage: Stage) => !inStage(stage).some((s) => s.active);
  // A tap counts only if no work came back to the stage after it.
  // A merged pull request approves the step that opened it, with no tap (read-pr-state-for-phases).
  const approved = (stage: Stage) => {
    const pullRequest = latest(inStage(stage))?.pullRequest;
    if (pullRequest !== undefined && merged.has(pullRequest.toLowerCase())) return true;
    return approvals.some(
      (a) =>
        a.project === project &&
        a.feature === name &&
        a.stage === stage &&
        a.at >= (latest(inStage(stage))?.at ?? 0),
    );
  };
  const next = nextStage(current, chain);
  // Moving on is not approving: an earlier finished stage the owner has not approved keeps asking, even once the
  // next phase has started (seat-threads-by-role).
  const earlierWaiting = chain
    .slice(0, chain.indexOf(current))
    .find(
      (stage) =>
        nextStage(stage, chain) !== undefined &&
        inStage(stage).length > 0 &&
        finished(stage) &&
        !approved(stage),
    );
  const waiting =
    earlierWaiting ?? (finished(current) && next !== undefined && !approved(current) ? current : undefined);
  // The holder is the open thread of the current step; between steps the row waits for the next role instead.
  const holder = latest(inStage(current).filter((s) => s.active));
  const waitingFor =
    holder === undefined && next !== undefined && !inStage(next).some((s) => s.active) ? next : undefined;
  const currentStep = steps.find((step) => step.stage === current);
  const waitingStep = steps.find((step) => step.stage === waiting);
  return {
    ...base,
    stage: trackStage(current, steps, open),
    ...(currentStep?.pullRequest !== undefined || currentStep?.branchPullRequest !== undefined
      ? { pullRequest: currentStep.pullRequest ?? currentStep.branchPullRequest }
      : {}),
    ...(waiting !== undefined ? { canApprove: waitingStep?.pullRequest === undefined } : {}),
    ...(holder !== undefined ? { holder: holder.teammate } : {}),
    ...(holder?.threadId !== undefined ? { threadId: holder.threadId } : {}),
    ...(currentStep?.title !== undefined ? { title: currentStep.title } : {}),
    ...(holder?.sessionId !== undefined ? { sessionId: holder.sessionId } : {}),
    ...(holder?.live !== undefined ? { live: holder.live } : {}),
    ...(waitingFor !== undefined ? { waitingFor } : {}),
    ...(waiting !== undefined ? { waiting } : {}),
    ...(finished(current) && next !== undefined && approved(current) ? { readyFor: next } : {}),
  };
}

/**
 * Every feature the office has seen, from an engine state built note by note (the server uses this). Features
 * are listed by project, then name, so the board never jumps around.
 */
export function featuresFrom(
  engine: EngineState,
  clock: Clock,
  roster: Roster,
  approvals: readonly FeatureApproval[] = [],
  names: ReadonlyMap<string, string> = new Map(),
  merged: ReadonlySet<string> = new Set(),
  publishes: readonly PublishRecord[] = [],
  asks: readonly NewerAsk[] = [],
  records: readonly PullRequestRecord[] = [],
): FeatureView[] {
  const nowMs = clock.now().getTime();
  const groups = new Map<
    string,
    { project: string; name: string; sightings: Sighting[]; workers: Set<string> }
  >();
  for (const { agentId, session } of seatedSessionsFrom(engine, clock, roster, names)) {
    const { state } = session;
    if (state.feature === undefined) continue;
    const key = JSON.stringify([state.project, state.feature]);
    const group = groups.get(key) ?? {
      project: state.project,
      name: state.feature,
      sightings: [],
      workers: new Set<string>(),
    };
    const sightings = sightingsOf(state, agentId, session.endsAt, nowMs, records);
    group.sightings.push(...sightings);
    // Working now: the thread's own teammate while it is live, and the reviewer while a hand-off is open.
    const live = session.endsAt > nowMs && state.state !== "idle" && state.state !== "done";
    if (live) group.workers.add(agentId);
    if (sightings.some((s) => s.stage === "review" && s.active)) group.workers.add("reviewer");
    groups.set(key, group);
  }
  const open = new Set(
    records.filter((r) => r.state === "open" || r.state === "draft").map((r) => pullRequestKey(r)),
  );
  const built = [...groups.values()].map((g) => ({
    group: g,
    view: viewOf(
      g.project,
      g.name,
      g.sightings,
      [...g.workers].sort(),
      approvals,
      Math.max(0, ...g.sightings.map((s) => s.at)),
      merged,
      open,
    ),
  }));
  const ties = publishedRows(built, publishes, asks);
  return built
    .map(({ view }) => finished(view, ties.get(featureKey(view))))
    .sort((a, b) => a.project.localeCompare(b.project) || a.name.localeCompare(b.name));
}

const featureKey = (view: Pick<FeatureView, "project" | "name">): string =>
  JSON.stringify([view.project, view.name]);

/** The rows sitting at Ship, with the threads that worked there, tied to the releases the door published. */
function publishedRows(
  built: readonly { group: { sightings: readonly Sighting[] }; view: FeatureView }[],
  publishes: readonly PublishRecord[],
  asks: readonly NewerAsk[],
): ReadonlyMap<string, ReleaseTie> {
  if (publishes.length === 0) return new Map();
  const rows = built
    .filter(({ view }) => view.stage === "ship")
    .map(({ group, view }) => {
      const ship = group.sightings.filter((s) => s.stage === "ship");
      const sessions = ship.flatMap((s) => (s.sessionId === undefined ? [] : [s.sessionId]));
      const starts = ship.flatMap((s) => (s.since === undefined ? [] : [s.since]));
      return {
        key: featureKey(view),
        project: view.project,
        sessions,
        since: starts.length === 0 ? 0 : Math.min(...starts),
      };
    });
  return tiePublishes(rows, publishes, asks);
}

/** A view with its Ship step finished by the release it asked for. */
function finished(view: FeatureView, tie: ReleaseTie | undefined): FeatureView {
  if (tie === undefined) return view;
  return {
    ...view,
    steps: view.steps.map((step) => (step.stage === "ship" ? { ...step, done: true as const } : step)),
    published: { version: tie.version, at: tie.at, ...(tie.link !== undefined ? { link: tie.link } : {}) },
  };
}

/** The same answer from a list of notes, for tests and replays. */
export function deriveFeatures(
  events: Iterable<AgentEvent>,
  clock: Clock,
  roster: Roster,
  approvals: readonly FeatureApproval[] = [],
  names: ReadonlyMap<string, string> = new Map(),
  merged: ReadonlySet<string> = new Set(),
  publishes: readonly PublishRecord[] = [],
  asks: readonly NewerAsk[] = [],
  records: readonly PullRequestRecord[] = [],
): FeatureView[] {
  let engine = emptyEngineState();
  for (const event of events) engine = applyEvent(engine, event);
  return featuresFrom(engine, clock, roster, approvals, names, merged, publishes, asks, records);
}

/** A thread with no feature, shown as its own one-step row so no active thread is hidden (never a feature). */
export interface LoneRow {
  readonly project: string;
  readonly sessionId: string;
  /** The teammate holding the thread. */
  readonly teammate: string;
  /** The step of the thread's role; absent for a Generalist, which has no stage. */
  readonly stage?: Stage;
  readonly model?: string;
  readonly threadId?: string;
  /** The thread's name without its role tag; absent when the thread was never named. */
  readonly title?: string;
  /** Short sanitized prompt topic, present only when the owner opted into shareTopic. */
  readonly topic?: string;
  /** First non-empty sanitized prompt topic for the thread, kept sticky for fallback thread titles. */
  readonly firstTopic?: string;
  /** The name of the thread's branch, shown when the thread was never named. */
  readonly branch?: string;
  /** The pull request the thread opened ("owner/repo#12"), for the row's badge. */
  readonly pullRequest?: string;
  /** Every pull request the thread reported or has on its own branch, newest first. */
  readonly pullRequests?: readonly string[];
  /** Whether the thread is working right now. */
  readonly working: boolean;
  /**
   * What this one thread is doing, from its own notes only. The row says "Running a command" from this and never
   * from the teammate's other threads, which may be doing something else entirely.
   */
  readonly live?: ThreadLive;
  /** What it says when it waits on the owner. */
  readonly waiting?: WaitingWords;
  /** Set when the thread named no role, so it sits at a holding place and the owner can choose one. */
  readonly roleMissing?: true;
  /** Set when the thread delegates work to subagents (sticky once subagent_started is seen). */
  readonly delegated?: true;
  /** When the thread started, in milliseconds since the epoch. */
  readonly since: number;
}

/** Every open thread with no feature, from an engine state built note by note. Ordered so the list never jumps. */
export function loneRowsFrom(
  engine: EngineState,
  clock: Clock,
  roster: Roster,
  names: ReadonlyMap<string, string> = new Map(),
  records: readonly PullRequestRecord[] = [],
): LoneRow[] {
  const nowMs = clock.now().getTime();
  const rows: LoneRow[] = [];
  for (const { agentId, session } of seatedSessionsFrom(engine, clock, roster, names)) {
    const { state } = session;
    if (state.feature !== undefined || session.endsAt <= nowMs) continue;
    const stage =
      state.role !== undefined
        ? ROLE_TO_STAGE.get(state.role.skill)
        : state.kind === undefined
          ? undefined
          : KIND_TO_STAGE.get(state.kind);
    const waiting = waitingWords(state);
    const title = titleWithoutRole(state.sessionName);
    const shown = pullRequestToShow(state.pullRequest, state.branch, records);
    const all = knownPullRequests(
      state.pullRequests ?? (state.pullRequest === undefined ? [] : [state.pullRequest]),
      state.branch === undefined ? [] : pullRequestsOnBranch(state.branch, records),
    );
    rows.push({
      project: state.project,
      sessionId: state.sessionId,
      teammate: agentId,
      ...(stage !== undefined ? { stage } : {}),
      ...(state.model !== undefined ? { model: state.model } : {}),
      ...(state.threadId !== undefined ? { threadId: state.threadId } : {}),
      ...(title !== undefined && title !== "" ? { title } : {}),
      ...(state.topic !== undefined && state.topic !== "" ? { topic: state.topic } : {}),
      ...(state.firstTopic !== undefined && state.firstTopic !== "" ? { firstTopic: state.firstTopic } : {}),
      ...(state.branch !== undefined ? { branch: state.branch } : {}),
      ...(shown !== undefined ? { pullRequest: shown } : {}),
      ...(all.length > 0 ? { pullRequests: all } : {}),
      working: waiting === undefined && state.state !== "idle" && state.state !== "done",
      live: liveOf(state),
      ...(waiting !== undefined ? { waiting } : {}),
      ...(state.roleMissing === true ? { roleMissing: true as const } : {}),
      ...(state.delegated === true ? { delegated: true as const } : {}),
      since: state.sessionSince,
    });
  }
  return rows.sort(
    (a, b) =>
      a.project.localeCompare(b.project) || a.since - b.since || a.sessionId.localeCompare(b.sessionId),
  );
}

/** The same answer from a list of notes, for tests and replays. */
export function deriveLoneRows(
  events: Iterable<AgentEvent>,
  clock: Clock,
  roster: Roster,
  names: ReadonlyMap<string, string> = new Map(),
  records: readonly PullRequestRecord[] = [],
): LoneRow[] {
  let engine = emptyEngineState();
  for (const event of events) engine = applyEvent(engine, event);
  return loneRowsFrom(engine, clock, roster, names, records);
}

/** The project's own chat: a row of its own, never a work thread (fix-thread-names-and-status). */
export interface ChatRow {
  readonly project: string;
  readonly sessionId: string;
  /** The cloud thread of the chat, for the row's link. */
  readonly threadId?: string;
  /** When the chat started, in milliseconds since the epoch. */
  readonly since: number;
}

/** The project's open chats, from an engine state built note by note. */
export function chatRowsFrom(engine: EngineState, clock: Clock): ChatRow[] {
  return chatSessionsFrom(engine, clock).map((s) => ({
    project: s.project,
    sessionId: s.sessionId,
    ...(s.threadId !== undefined ? { threadId: s.threadId } : {}),
    since: s.sessionSince,
  }));
}
