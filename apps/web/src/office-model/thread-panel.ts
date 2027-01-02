import {
  agentKeyOf,
  approvalWords,
  featureCandidate,
  loneCandidate,
  openItems,
  pullRequestBadge,
  pullRequestLines,
  type UnreadLookup,
  pullRequestUrl,
  modelWords,
  projectLabel,
  shownUnder,
  readableName,
  showMeTarget,
  stageWord,
  STATUS,
  titleWithoutRole,
  UNKNOWN_PROJECT,
  waitingForWords,
  waitingWords,
  type ChatRow,
  type ArchiveReason,
  type FeatureView,
  type LoneRow,
  type OpenCandidate,
  type PullRequestFacts,
  type PullRequestHealthStatus,
  type PullRequestLines,
  minutesBehind,
  type ProjectAliases,
  type ProjectNames,
  type WaitingThread,
  ROLE_NAMES,
  ROLE_TAGS,
  ROLE_TO_STAGE,
  roleKeyOfTag,
  type Stage,
  type ThreadBoard,
  type WaitingWords,
} from "@parks-and-recs/core";
import type { AgentRow } from "../store/office-store.ts";
import { doingNow } from "./doing-now.ts";
import { nameOf } from "./names.ts";
import { quietNews } from "./quiet.ts";
import { modelOf } from "./model-rule.ts";
import { inLineWords, roleNameFor, teammateRole } from "./queue.ts";
import type { ReleaseEntry, ReleasesView } from "./releases.ts";
import { publishedWords, releaseRowWords } from "./release-row-words.ts";

/**
 * The Threads panel as data (spec: name-the-ask-in-needs-you). One pure function turns what the office already knows
 * (features, threads with no feature, threads in line, the team) into project groups of rows, so the panel, its
 * filter and the alert counts can never disagree. Nothing here reads message text or guesses: a fact the office does
 * not have is simply absent.
 */

export { readableName };

/** Where a row is: waiting on you first, then working, quiet, and last waiting for a teammate. */
export type RowState = "needs" | "working" | "quiet" | "line";
const RANK: Readonly<Record<RowState, number>> = { needs: 0, working: 1, quiet: 2, line: 3 };

export interface PanelStep {
  readonly stage: Stage;
  /** Design, Spec, Build, Review, QA or Ship: every step carries its name. */
  readonly label: string;
  /** Done is a tick, now is the step the work is in, todo has not started. */
  readonly tone: "done" | "now" | "todo";
  /** Who did this step, once work was seen in it: for the row's unfolded list (Agent, Role, Model). */
  readonly by?: { readonly name: string; readonly role: string; readonly model?: string };
}

export interface PanelHolder {
  readonly agentId: string;
  readonly name: string;
  /** "Builder", or "Extra Builder". */
  readonly role: string;
  readonly model?: string;
}

/**
 * What a row is doing, in the words the counts use. Every row has exactly one, so the numbers in a project's header
 * and in the top line are counted from the same rows and always add up.
 *  - needs: waiting on you
 *  - working: a teammate is on it and the office heard from it lately
 *  - silent: a teammate is on it but the office has had no news for a while
 *  - review: its work is done and it waits for a Reviewer or a QA tester to start
 *  - between: its work is done and it waits for the next teammate (Builder, Spec writer, Release keeper...)
 *  - seat: a new thread waiting in line for a teammate with its role
 *  - answered: the thread replied and waits for you to read it
 *  - idle: open but nobody is on it
 *  - chat: a project's own chat, which is not work
 */
export type RowPhase =
  "needs" | "working" | "silent" | "review" | "between" | "seat" | "answered" | "idle" | "chat";

export interface PanelRow {
  readonly key: string;
  /** Which count the row belongs to (see RowPhase). */
  readonly phase: RowPhase;
  readonly title: string;
  /** The office's own project name, which the filter and the groups are keyed by. */
  readonly project: string;
  readonly state: RowState;
  /** What the row says in its state: "Working", "Needs you", "Waiting for a Reviewer". */
  readonly stateWords: string;
  /** What the teammate is doing right now, in the office's words for the tool; absent when it adds nothing. */
  readonly doing?: string;
  /** The library agent the thread reported, as a quiet line; a claim of the thread, never an ask (shared-agent-library). */
  readonly agentLine?: {
    /** The whole line as plain words, for a label and for tests. */
    readonly words: string;
    readonly name: string;
    readonly version: number;
    readonly newer?: string;
  };
  /** What the thread waits for when it asked for something. */
  readonly ask?: WaitingWords;
  /** The step ("Design", "Spec") whose finished work waits for your approval, when nothing else is asked. */
  readonly approvalStep?: string;
  readonly steps: readonly PanelStep[];
  /** The thread named no role, so the row offers the choice of one (even while it also asks something). */
  readonly roleMissing?: true;
  /** The thread reported no title: the row says it needs fixing, never a made-up name (show-real-thread-titles). */
  readonly titleMissing?: true;
  /** The row shows a stand-in built from its role, not the thread's own title (match-project-name-and-titles). */
  readonly standIn?: true;
  /** The thread's project could not be named: the row says so quietly (report-project-name-for-every-thread). */
  readonly projectMissing?: true;
  /** The quiet "Needs fixing: ..." line of a row that has a title but lacks a role or a project name. */
  readonly fixWords?: string;
  readonly holder?: PanelHolder;
  /** The badge with its number, and the one Thread link. Either is absent when the office has no address. */
  readonly links: {
    readonly pullRequest?: {
      readonly href: string;
      readonly badge: string;
      /** "owner/repo#12" in lower case, the name GitHub's reading is looked up by. */
      readonly key: string;
    };
    readonly thread?: string;
    /** The published release, for a row that a release finished. */
    readonly release?: string;
  };
  /** Only on a finished step with no pull request, where the office can record the tap. */
  readonly approve?: {
    readonly project: string;
    readonly feature: string;
    readonly stage: Stage;
    readonly button: string;
  };
  /** The thread that named no role, so the row can offer a role choice. */
  readonly sessionId?: string;
  /** When the row started waiting on you, to order the longest wait first. */
  readonly since?: number;
  /** The status of its pull request, when GitHub was read and said one (show-pull-request-health). Quiet: never counted. */
  readonly health?: PullRequestHealthStatus;
  /** Only for "Checks running", and only once its reading is over 5 minutes behind: the whole minutes it is behind. */
  readonly healthReadMinutes?: number;
  /** On her list as something to look at, with every open pull request ready: the line reads "Ready to merge". */
  readonly readyToMerge?: true;
  /**
   * Every pull request of the thread, as the lines a row draws (show-one-line-per-pull-request): open ones newest
   * first with their own status, and the ended ones counted. Absent for a row with no pull request.
   */
  readonly pullRequestLines?: PullRequestLines;
  /** On her list, with two or more open pull requests: one ask, "Look at these N pull requests". */
  readonly lookAt?: number;
  /** The pull requests the thread knows, before they are read against GitHub; the lines are built from these. */
  readonly pullRequestRefs?: readonly string[];
  /**
   * A thread that works with no teammate seated (show-working-threads-without-desk): what the row shows in place of
   * the teammate. Only what the office knows is present; nothing is guessed.
   */
  readonly noDesk?: { readonly role?: string; readonly cloud?: true; readonly model?: string };
}

export interface ProjectGroup {
  readonly project: string;
  /** What you named the project, else the office's name. */
  readonly name: string;
  /** How many rows wait on you. */
  readonly waiting: number;
  readonly working: number;
  /** Every row of the group counted by its phase: the numbers in its header, all from the rows below it. */
  readonly counts: PhaseCounts;
  readonly rows: readonly PanelRow[];
}

export interface FreeTeammate {
  readonly agentId: string;
  readonly name: string;
  readonly role: string;
}

/** Work that no longer needs you, kept in the Archive menu with why and when (clear-stale-approvals). */
export interface ArchivedRow {
  readonly row: PanelRow;
  readonly reason: ArchiveReason;
  /** For a quiet row: how long it had been quiet when it moved, in milliseconds (so the words are exact). */
  readonly after?: number;
  /** When it moved to the Archive, in milliseconds since the epoch. */
  readonly at: number;
}

export interface ThreadPanel {
  readonly groups: readonly ProjectGroup[];
  readonly free: readonly FreeTeammate[];
  /** Newest first. Never counted anywhere: the header, tab, lantern and N key read only the open rows. */
  readonly archived: readonly ArchivedRow[];
}

export interface ThreadPanelInput {
  readonly rows: readonly AgentRow[];
  readonly features: readonly FeatureView[];
  readonly threads: ThreadBoard;
  readonly names: ProjectNames;
  /** Projects the owner shows under another ("Show under"): they group, count and filter as one. */
  readonly aliases?: ProjectAliases;
  readonly now: number;
  /** What GitHub says about pull requests; absent until the office can read them, and then nothing is claimed. */
  readonly pullRequestFacts?: PullRequestFacts;
  /** The status of each open pull request by "owner/repo#12", from a reading that can be trusted. */
  readonly pullRequestHealth?: ReadonlyMap<string, PullRequestHealthStatus>;
  /** When each running pull request was last looked at, by the same key, so "Checks running" can say how old it is. */
  readonly pullRequestReadAt?: ReadonlyMap<string, number>;
  /** Why an open pull request has no status, by the same key; only a quiet note on its line (never counted). */
  readonly pullRequestUnread?: UnreadLookup;
  /** The release cards on the desk, so a Ship row can say where its release stands. Absent: the usual words. */
  readonly releases?: Pick<ReleasesView, "open" | "held" | "done">;
  /** Each library agent's current version by its name (any capitals and spacing), to say a newer one exists. */
  readonly agentVersions?: Readonly<Record<string, number>>;
}

/** "Agent: iOS builder · reported v3", with "v5 is newer" when the library moved on. Nothing when none was reported. */
const agentLineField = (
  agent: Parameters<typeof agentLineOf>[0],
  versions: Readonly<Record<string, number>>,
): { agentLine?: NonNullable<PanelRow["agentLine"]> } => {
  const line = agentLineOf(agent, versions);
  return line === undefined ? {} : { agentLine: line };
};

function agentLineOf(
  agent: { readonly name: string; readonly version: number } | undefined,
  versions: Readonly<Record<string, number>>,
): PanelRow["agentLine"] {
  if (agent === undefined) return undefined;
  const current = new Map(Object.entries(versions)).get(agentKeyOf(agent.name));
  const words = `Agent: ${agent.name} · reported v${String(agent.version)}`;
  return current !== undefined && current > agent.version
    ? { words, name: agent.name, version: agent.version, newer: `v${String(current)} is newer` }
    : { words, name: agent.name, version: agent.version };
}

const NO_FACTS: PullRequestFacts = new Map();
const NO_HEALTH: ReadonlyMap<string, PullRequestHealthStatus> = new Map();
const NO_READ_AT: ReadonlyMap<string, number> = new Map();
const NO_UNREAD: UnreadLookup = () => undefined;
const ANSWERED_WORDS = "Has an answer for you";

/** What the office knows about each pull request's reading, for the rule on pull requests it cannot read. */
interface PullRequestReads {
  readonly facts: PullRequestFacts;
  readonly health: ReadonlyMap<string, PullRequestHealthStatus>;
  readonly unread: UnreadLookup;
}

/**
 * The reasons that will not clear on their own. "Not reading" belongs here: with no usable GitHub reading on this
 * computer nothing will ever settle the pull request. "Not yet" is left out because the next reading settles it.
 */
const STUCK_UNREAD: ReadonlySet<string> = new Set([
  "repo-refused",
  "checks-refused",
  "read-failed",
  "not-reading",
]);

/**
 * Whether every pull request of a row that is still open is one the office cannot read for a lasting reason.
 * Ended ones (merged or closed) do not count either way; with none open, nothing is unreadable.
 */
function allUnreadable(base: OpenCandidate, reads: PullRequestReads): boolean {
  const refs = base.pullRequests ?? (base.pullRequest === undefined ? [] : [base.pullRequest]);
  const open = refs
    .map((r) => r.toLowerCase())
    .filter((k) => {
      const state = reads.facts.get(k)?.state;
      return state !== "merged" && state !== "closed";
    });
  return (
    open.length > 0 &&
    open.every((k) => {
      const reason = reads.health.has(k) ? undefined : reads.unread(k);
      return reason !== undefined && STUCK_UNREAD.has(reason);
    })
  );
}

/** The facts the archive rules need for one row; only rows that wait on you can ever be archived. */
function candidatesOf(
  features: readonly FeatureView[],
  threads: ThreadBoard,
  rows: readonly AgentRow[],
  panelRows: readonly PanelRow[],
  reads: PullRequestReads,
): Map<string, OpenCandidate> {
  // A row that only says ANSWERED_WORDS is settled by the same rules as an ask: its pull request ending,
  // its thread ending, or four quiet hours (an answer nobody opened is a leftover, not work in progress).
  const waiting = new Set(
    panelRows.filter((r) => r.state === "needs" || r.stateWords === ANSWERED_WORDS).map((r) => r.key),
  );
  // A row that just says Quiet asks nothing, but its pull request ending still settles it (quiet-row-merged-pr).
  const idle = new Set(panelRows.filter((r) => r.state === "quiet").map((r) => r.key));
  // Rows that only have an answer or sit quiet ask the owner nothing, so with no pull request they leave sooner than
  // a question, an approval or a permission prompt (clear-stale-rows). A row in line or unsure keeps the long period.
  const calm = (key: string): { readonly needsOwner?: false; readonly answered?: true } => {
    const isAnswered = panelRows.some(
      (r) => r.key === key && r.state !== "needs" && r.stateWords === ANSWERED_WORDS,
    );
    const isQuiet = panelRows.some((r) => r.key === key && r.state === "quiet");
    if (!isQuiet && !isAnswered) return {};
    return { needsOwner: false, ...(isAnswered ? { answered: true as const } : {}) };
  };
  const out = new Map<string, OpenCandidate>();
  for (const f of features) {
    const base = featureCandidate(f);
    const inLine = panelRows.some((r) => r.key === base.key && r.state === "line");
    if (inLine && base.pullRequest !== undefined) {
      // Waiting in line for the next teammate with a pull request: only that pull request ending settles it. Quiet
      // time never does, so no news time is given (a queue is allowed to wait). The one exception is a row whose
      // pull requests the office cannot read at all: nothing could ever settle it, so its own news time counts.
      const { lastNewsAt: _quiet, ...rest } = base;
      out.set(base.key, {
        ...rest,
        waiting: true,
        ...(allUnreadable(base, reads) && base.lastNewsAt !== undefined
          ? { lastNewsAt: base.lastNewsAt }
          : {}),
      });
      continue;
    }
    out.set(base.key, {
      ...base,
      // With no pull request a row in line settles like an answer: after the same quiet hours (cleanup-gaps).
      waiting: inLine || waiting.has(base.key),
      ...(idle.has(base.key) ? { idle: true } : {}),
      ...calm(base.key),
      // A row counts only its own news. A teammate may hold several threads (in any project), so another thread's
      // news must never keep a finished one at home (clear-between-step-rows, clear-quiet-leftover-rows).
      ...(base.lastNewsAt !== undefined ? { lastNewsAt: base.lastNewsAt } : {}),
    });
  }
  for (const t of threads.lone) {
    const base = loneCandidate(t);
    out.set(base.key, {
      ...base,
      waiting: waiting.has(base.key),
      ...(idle.has(base.key) ? { idle: true } : {}),
      ...calm(base.key),
    });
  }
  for (const w of threads.waiting) {
    // A thread still waiting for a seat has said nothing since its last note; the same quiet hours archive it.
    const key = `line:${w.sessionId}`;
    out.set(key, { key, waiting: true, lastNewsAt: w.lastHeardAt ?? w.since });
  }
  for (const r of rows) {
    const key = `agent:${r.agentId}`;
    const news = r.lastHeardAt ?? r.since;
    out.set(key, {
      key,
      waiting: waiting.has(key),
      ...(idle.has(key) ? { idle: true } : {}),
      ...calm(key),
      ...(news !== undefined ? { lastNewsAt: news } : {}),
      ...(r.pullRequest !== undefined ? { pullRequest: r.pullRequest } : {}),
      ...(r.pullRequests !== undefined && r.pullRequests.length > 0 ? { pullRequests: r.pullRequests } : {}),
    });
  }
  return out;
}

const APPROVE_BUTTON = (stage: Stage): string => capital(approvalWords(stage));

function holderOf(
  rows: readonly AgentRow[],
  agentId: string | undefined,
  model: string | undefined,
): PanelHolder | undefined {
  const row = rows.find((r) => r.agentId === agentId);
  if (row === undefined || agentId === undefined) return undefined;
  return {
    agentId,
    name: nameOf(row),
    role: teammateRole(row, rows),
    ...(model !== undefined ? { model } : {}),
  };
}

/** The pull requests a row knows: its whole list, else the one it names (older rows carry only that one). */
function pullRequestRefsOf(
  all: readonly string[] | undefined,
  one: string | undefined,
): { readonly pullRequestRefs?: readonly string[] } {
  const refs = all !== undefined && all.length > 0 ? all : one === undefined ? [] : [one];
  return refs.length > 0 ? { pullRequestRefs: refs } : {};
}

/** The pull request badge and the Thread link, by the same rule as Show me, so no list can disagree with it. */
function linksOf(session: Parameters<typeof showMeTarget>[0]): PanelRow["links"] {
  const target = showMeTarget(session);
  if (target.kind === "pull-request") {
    return {
      pullRequest: {
        href: target.href,
        badge: target.badge,
        key: (session.pullRequest ?? "").toLowerCase(),
      },
      ...(target.threadHref !== undefined ? { thread: target.threadHref } : {}),
    };
  }
  return target.kind === "thread" ? { thread: target.href } : {};
}

function stepsOf(
  stages: readonly Stage[],
  current: Stage | undefined,
  rows: readonly AgentRow[],
  seen: readonly FeatureView["steps"][number][] = [],
  /** The model of whoever holds the step in progress, for when the step itself named none. */
  currentModel?: string,
): PanelStep[] {
  const at = current === undefined ? -1 : stages.indexOf(current);
  return stages.map((stage, i) => {
    const done = seen.find((step) => step.stage === stage && step.seen);
    // A step the office knows is finished (its release was published) is done even when it is the one the row is at.
    const finished = seen.some((step) => step.stage === stage && step.done === true);
    const who = rows.find((r) => r.agentId === done?.teammate);
    const model = done?.model ?? (stage === current ? currentModel : undefined);
    return {
      stage,
      label: stageWord(stage),
      tone: finished || i < at ? "done" : i === at ? "now" : "todo",
      ...(who !== undefined
        ? {
            by: {
              name: nameOf(who),
              role: teammateRole(who, rows),
              ...(model !== undefined ? { model: modelWords(model) } : {}),
            },
          }
        : {}),
    };
  });
}

/** What one thread's own notes say: all the working words need, whether they come from a row or a thread. */
interface LiveFacts {
  readonly state: AgentRow["state"];
  readonly tool?: string;
  readonly statusLine?: string;
  readonly lastHeardAt?: number;
}

/** The facts of a teammate's own row, for a feature (which the office tracks by teammate). */
const factsOfRow = (row: AgentRow): LiveFacts => ({
  state: row.state,
  ...(row.tool !== undefined ? { tool: row.tool } : {}),
  ...(row.statusLine !== undefined ? { statusLine: row.statusLine } : {}),
  ...(row.lastHeardAt !== undefined ? { lastHeardAt: row.lastHeardAt } : {}),
});

/**
 * A working row: "Working" with what it does, or quiet when the office has had no news for a while. What it does
 * is only the tool or status line: never the thread's title or topic, because the row already shows its title.
 */
function liveness(
  facts: LiveFacts | undefined,
  now: number,
): { state: "working" | "quiet"; phase: "working" | "silent"; stateWords: string; doing?: string } {
  const quiet = facts === undefined ? undefined : quietNews(facts, now);
  const doing = facts === undefined ? undefined : doingNow(facts);
  const said = doing === undefined || doing === "Working" ? {} : { doing };
  if (quiet !== undefined)
    return { state: "quiet", phase: "silent", stateWords: capital(quiet.words), ...said };
  return { state: "working", phase: "working", stateWords: "Working", ...said };
}

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** Whether the current step's thread reported a pull request (one found only by branch never hides the tap). */
const notedPullRequest = (feature: FeatureView): boolean =>
  feature.steps.find((s) => s.stage === feature.stage)?.pullRequest !== undefined;

function featureRow(
  feature: FeatureView,
  rows: readonly AgentRow[],
  now: number,
  releases?: readonly ReleaseEntry[],
  agentVersions: Readonly<Record<string, number>> = {},
): PanelRow {
  const stages = feature.steps.map((s) => s.stage);
  const current = feature.waiting ?? feature.stage;
  const holderId = feature.holder ?? feature.steps.find((s) => s.stage === current)?.teammate;
  const holderRow = rows.find((r) => r.agentId === holderId);
  // The holder's own thread decides what it asks and does; the teammate's row is only the fallback for a feature
  // that carries no thread facts. A teammate may hold several threads, and none may borrow another's ask.
  const live = feature.live;
  const facts: LiveFacts | undefined =
    live !== undefined
      ? {
          state: live.state,
          ...(live.tool !== undefined ? { tool: live.tool } : {}),
          ...(live.statusLine !== undefined ? { statusLine: live.statusLine } : {}),
          lastHeardAt: live.lastEventAt,
        }
      : holderRow === undefined
        ? undefined
        : factsOfRow(holderRow);
  const ask =
    live !== undefined ? waitingWords(live) : holderRow === undefined ? undefined : waitingWords(holderRow);
  const model = feature.steps.find((s) => s.teammate === holderId && s.stage === current)?.model;
  const approveStage =
    feature.canApprove === true && !notedPullRequest(feature) ? feature.waiting : undefined;
  const betweenFor =
    feature.holder === undefined && feature.waiting === undefined ? feature.waitingFor : undefined;
  let state: RowState = "quiet";
  let phase: RowPhase = "idle";
  let stateWords = "Quiet";
  let doing: string | undefined;
  if (ask !== undefined || feature.waiting !== undefined) {
    state = "needs";
    phase = "needs";
    stateWords = ask?.text ?? "Waiting for your approval";
  } else if (betweenFor !== undefined) {
    state = "line";
    phase = betweenFor === "review" || betweenFor === "qa" ? "review" : "between";
    stateWords = waitingForWords(betweenFor);
  } else if (facts?.state === "replied") {
    state = "quiet";
    phase = "answered";
    // A Ship row says where its release stands, instead of "has an answer", when a card of its thread is on the desk.
    stateWords =
      (feature.stage === "ship" ? releaseRowWords(feature.sessionId, releases) : undefined) ?? ANSWERED_WORDS;
  } else if (feature.working.length > 0) {
    ({ state, phase, stateWords, doing } = liveness(facts, now));
  }
  const holder = holderOf(rows, holderId, model);
  return {
    key: `feature:${feature.project}/${feature.name}`,
    phase,
    ...(feature.sessionId !== undefined ? { sessionId: feature.sessionId } : {}),
    // The current thread's real title (no role tag); the readable label only when none is known (no warning).
    title: feature.title ?? readableName(feature.name),
    project: feature.project,
    state,
    stateWords,
    ...(doing !== undefined ? { doing } : {}),
    ...agentLineField(live?.agent, agentVersions),
    ...(ask !== undefined ? { ask } : {}),
    ...(feature.waiting !== undefined && ask === undefined
      ? { approvalStep: stageWord(feature.waiting) }
      : {}),
    ...pullRequestRefsOf(feature.pullRequests, feature.pullRequest),
    steps: stepsOf(
      stages,
      // Between two steps the step it waits for is the next one: everything before it stays done.
      betweenFor ?? current,
      rows,
      feature.steps,
      holderRow === undefined ? undefined : modelOf(holderRow),
    ),
    ...(holder !== undefined ? { holder } : {}),
    links: linksOf(
      feature.published === undefined
        ? { runsIn: holderRow?.runsIn, threadId: feature.threadId, pullRequest: feature.pullRequest }
        : {
            // A finished release row has no open thread, so its link comes from the thread that did the Ship step.
            runsIn: holderRow?.runsIn ?? feature.live?.runsIn,
            threadId: feature.threadId ?? feature.steps.find((s) => s.stage === "ship")?.threadId,
            pullRequest: feature.pullRequest,
          },
    ),
    ...(approveStage !== undefined
      ? {
          approve: {
            project: feature.project,
            feature: feature.name,
            stage: approveStage,
            button: APPROVE_BUTTON(approveStage),
          },
        }
      : {}),
  };
}

function loneRow(
  thread: LoneRow,
  rows: readonly AgentRow[],
  now: number,
  names: ProjectNames,
  agentVersions: Readonly<Record<string, number>> = {},
): PanelRow {
  const holder = holderOf(rows, thread.teammate, thread.model);
  const holderRow = rows.find((r) => r.agentId === thread.teammate);
  let state: RowState = "quiet";
  let phase: RowPhase = thread.live?.state === "replied" ? "answered" : "idle";
  // Its own notes decide, never the teammate's other threads (a teammate may hold several).
  const live = thread.live;
  let stateWords = live?.state === "replied" ? ANSWERED_WORDS : "Quiet";
  let doing: string | undefined;
  if (thread.waiting !== undefined) {
    state = "needs";
    phase = "needs";
    stateWords = thread.waiting.text;
  } else if (thread.working && live?.state !== "replied") {
    ({ state, phase, stateWords, doing } = liveness(
      live === undefined
        ? undefined
        : {
            state: live.state,
            ...(live.tool !== undefined ? { tool: live.tool } : {}),
            ...(live.statusLine !== undefined ? { statusLine: live.statusLine } : {}),
            lastHeardAt: live.lastEventAt,
          },
      now,
    ));
  }
  return {
    key: `thread:${thread.sessionId}`,
    phase,
    ...titleAndFixing(
      thread.title,
      thread.roleMissing === true,
      thread.project,
      names,
      holderRow === undefined ? undefined : teammateRole(holderRow, rows),
      undefined,
      thread.firstTopic ?? thread.topic,
      thread.delegated === true,
    ),
    project: thread.project,
    state,
    stateWords,
    ...(doing !== undefined ? { doing } : {}),
    ...agentLineField(live?.agent, agentVersions),
    ...(thread.waiting !== undefined ? { ask: thread.waiting } : {}),
    ...pullRequestRefsOf(thread.pullRequests, thread.pullRequest),
    steps: thread.stage === undefined ? [] : stepsOf([thread.stage], thread.stage, rows),
    ...(holder !== undefined ? { holder } : {}),
    links: linksOf({ runsIn: holderRow?.runsIn, threadId: thread.threadId, pullRequest: thread.pullRequest }),
    sessionId: thread.sessionId,
    ...(thread.roleMissing === true ? { roleMissing: true as const } : {}),
    since: thread.since,
  };
}

/**
 * An agent that works, waits on you or has a reply for you but holds no thread row (a scheduled agent): it still
 * needs a place. A reply sits as a quiet row and goes when you write to that session again.
 */
function agentRow(row: AgentRow, rows: readonly AgentRow[]): PanelRow {
  const ask = waitingWords(row);
  const replied = STATUS[row.state].group === "for-you";
  const named = titleWithoutRole(row.sessionName);
  return {
    key: `agent:${row.agentId}`,
    phase: ask !== undefined ? "needs" : replied ? "answered" : "working",
    title: named === undefined || named === "" ? row.title : named,
    project: row.projectKey ?? row.project ?? UNKNOWN_PROJECT,
    state: ask !== undefined ? "needs" : replied ? "quiet" : "working",
    stateWords: ask !== undefined ? ask.text : replied ? ANSWERED_WORDS : "Working",
    ...(ask !== undefined ? { ask } : {}),
    steps: [],
    holder: holderOf(rows, row.agentId, row.model) as PanelHolder,
    links: linksOf({ runsIn: row.runsIn, threadId: row.threadId, pullRequest: row.pullRequest }),
    ...(row.since !== undefined ? { since: row.since } : {}),
  };
}

/** The project's own chat: quiet, no role question, no teammate held (fix-thread-names-and-status). */
function chatRow(chat: ChatRow): PanelRow {
  return {
    key: `chat:${chat.sessionId}`,
    phase: "chat",
    title: "Project chat",
    project: chat.project,
    state: "quiet",
    stateWords: "Orchestrator",
    steps: [],
    links: linksOf({ runsIn: undefined, threadId: chat.threadId, pullRequest: undefined }),
    sessionId: chat.sessionId,
    since: chat.since,
  };
}

/**
 * The parts of a thread's identity the office could not find, in the order the row says them. The line is built from
 * this list, so a further missing part needs no new branch.
 */
function missingParts(missing: {
  readonly title: boolean;
  readonly role: boolean;
  readonly project: boolean;
}): string[] {
  return [
    ...(missing.title ? ["no title"] : []),
    ...(missing.role ? ["no role"] : []),
    ...(missing.project ? ["no project name"] : []),
  ];
}

/** "no a", "no a and no b", "no a, no b and no c". */
function fixingLine(parts: readonly string[]): string {
  const last = parts.at(-1);
  const head = parts.slice(0, -1);
  return `Needs fixing: ${head.length === 0 ? (last ?? "") : `${head.join(", ")} and ${last ?? ""}`}`;
}

const BARE_ROLE_NAMES: ReadonlySet<string> = new Set([
  ...[...ROLE_TAGS.keys()].map((k) => k.toLowerCase()),
  ...[...ROLE_NAMES.values()].map((v) => v.toLowerCase()),
]);

/** Whether a thread title is only a bare role label (e.g. "Builder", "Extra Generalist"), not a task title. */
export function isBareRoleLabel(text: string | undefined): boolean {
  if (text === undefined) return false;
  const normalized = text
    .trim()
    .replace(/[\s_-]+/g, " ")
    .toLowerCase();
  if (normalized === "") return false;
  const stripped = normalized.replace(/^extra\s+/, "");
  return BARE_ROLE_NAMES.has(stripped) || roleKeyOfTag(stripped) !== undefined;
}

/**
 * What a row says when its thread reported no title (show-real-thread-titles, section 20.4 of the Team Area Threads
 * drawing): a plain warning, never a branch name, a project name or a made-up label. A thread with a title but no
 * role or no project name gets the same quiet line under its state instead. The project counts as missing only for
 * the reserved project the owner has not named; it is never an alert and adds to no count.
 *
 * When a thread's title is only a bare role label (e.g. "Builder" or "Reviewer"), prefer a formatted feature name
 * over both the bare role label and raw firstTopic; otherwise prefer a sanitized firstTopic; otherwise fall back to
 * the role stand-in without adding a duplicate "no title" warning when the role is already known.
 */
export function titleAndFixing(
  title: string | undefined,
  roleMissing: boolean,
  project: string,
  names: ProjectNames,
  role?: string,
  feature?: string,
  topic?: string,
  delegated?: boolean,
): Pick<PanelRow, "title" | "titleMissing" | "standIn" | "projectMissing" | "fixWords"> {
  const own = new Map(Object.entries(names)).get(project);
  const projectMissing = project === UNKNOWN_PROJECT && (own === undefined || own === "");
  const cleanTitle = nonEmpty(title);
  const cleanTopic = nonEmpty(topic);
  const cleanFeature = nonEmpty(feature);
  const featureLabel =
    cleanFeature !== undefined && cleanFeature.toLowerCase() !== "none"
      ? readableName(cleanFeature)
      : undefined;
  const bareRoleTitle = cleanTitle !== undefined && isBareRoleLabel(cleanTitle);
  if (bareRoleTitle) {
    const preferred = featureLabel ?? cleanTopic;
    const parts = missingParts({
      title: false,
      role: roleMissing,
      project: projectMissing,
    });
    if (preferred !== undefined) {
      return {
        title: preferred,
        ...(projectMissing ? { projectMissing: true as const } : {}),
        ...(parts.length > 0 ? { fixWords: fixingLine(parts) } : {}),
      };
    }
    const standIn = !roleMissing
      ? (standInTitle(role, feature) ?? (delegated === true ? "Coordinator" : undefined))
      : delegated === true
        ? "Coordinator"
        : undefined;
    return {
      title: standIn ?? cleanTitle,
      ...(standIn !== undefined ? { standIn: true as const } : {}),
      ...(projectMissing ? { projectMissing: true as const } : {}),
      ...(parts.length > 0 ? { fixWords: fixingLine(parts) } : {}),
    };
  }
  const resolvedTitle = cleanTitle ?? cleanTopic ?? (delegated === true ? featureLabel : undefined);
  if (resolvedTitle === undefined && delegated === true) {
    const parts = missingParts({
      title: false,
      role: roleMissing,
      project: projectMissing,
    });
    return {
      title: "Coordinator",
      standIn: true as const,
      ...(projectMissing ? { projectMissing: true as const } : {}),
      ...(parts.length > 0 ? { fixWords: fixingLine(parts) } : {}),
    };
  }
  const parts = missingParts({
    title: resolvedTitle === undefined,
    role: roleMissing,
    project: projectMissing,
  });
  // A thread with no title (or opted-in topic) but a known role shows that role in its place.
  const standIn = resolvedTitle === undefined && !roleMissing ? standInTitle(role, feature) : undefined;
  return {
    title: resolvedTitle ?? standIn ?? fixingLine(parts),
    ...(resolvedTitle === undefined ? { titleMissing: true as const } : {}),
    ...(standIn !== undefined ? { standIn: true as const } : {}),
    ...(projectMissing ? { projectMissing: true as const } : {}),
    ...((resolvedTitle !== undefined || standIn !== undefined) && parts.length > 0
      ? { fixWords: fixingLine(parts) }
      : {}),
  };
}

/**
 * The words that stand in for a title nobody read: "<Role>: <feature in words>", or the role alone when there is no
 * feature. Nothing for an unknown role, and nothing for Generalist, which says nothing about the work. Never the
 * branch or a made-up name.
 */
export function standInTitle(role: string | undefined, feature: string | undefined): string | undefined {
  if (role === undefined || role.trim() === "" || role.trim().toLowerCase() === "generalist")
    return undefined;
  const words = (feature ?? "").replace(/[-_]+/g, " ").trim();
  return words === "" || words.toLowerCase() === "none" ? role : `${role}: ${words}`;
}

/** The text itself, or nothing when there is none. */
const nonEmpty = (text: string | undefined): string | undefined =>
  text === undefined || text === "" ? undefined : text;

const NO_DESK = " · no desk yet";

/**
 * The words, state and phase of a thread in line, from its own notes (show-working-threads-without-desk). Being in
 * line never changes what the thread is doing. "Waiting" is kept only for a thread that has done no work yet.
 */
function lineState(
  thread: WaitingThread,
  position: number,
  now: number,
  rows: readonly AgentRow[],
): Pick<PanelRow, "state" | "phase" | "stateWords" | "doing" | "ask"> {
  const waitingFor = (): ReturnType<typeof lineState> => ({
    state: "line",
    phase: "seat",
    stateWords: inLineWords(thread, position, now, rows),
  });
  if (thread.worked !== true || thread.state === undefined) return waitingFor();
  const ask = waitingWords({
    state: thread.state,
    ...(thread.tool !== undefined ? { tool: thread.tool } : {}),
    ...(thread.statusLine !== undefined ? { statusLine: thread.statusLine } : {}),
    ...(thread.runsIn !== undefined ? { runsIn: thread.runsIn } : {}),
  });
  if (ask !== undefined) return { state: "needs", phase: "needs", stateWords: ask.text, ask };
  if (thread.state === "replied") {
    return { state: "quiet", phase: "answered", stateWords: ANSWERED_WORDS + NO_DESK };
  }
  if (thread.state === "idle" || thread.state === "done" || thread.state === "clocked_out") {
    return { state: "quiet", phase: "idle", stateWords: "Quiet" + NO_DESK };
  }
  const live = liveness(
    {
      state: thread.state,
      ...(thread.tool !== undefined ? { tool: thread.tool } : {}),
      ...(thread.statusLine !== undefined ? { statusLine: thread.statusLine } : {}),
      ...(thread.lastHeardAt !== undefined ? { lastHeardAt: thread.lastHeardAt } : {}),
    },
    now,
  );
  return { ...live, stateWords: live.stateWords + NO_DESK };
}

function lineRows(
  threads: ThreadBoard,
  rows: readonly AgentRow[],
  now: number,
  names: ProjectNames,
): PanelRow[] {
  return threads.waiting.map((thread, index) => {
    const stage = ROLE_TO_STAGE.get(thread.skill);
    const title = nonEmpty(titleWithoutRole(thread.sessionName));
    const noDesk: NonNullable<PanelRow["noDesk"]> = {
      ...(thread.skill !== "" ? { role: roleNameFor(thread.skill, rows) } : {}),
      ...(thread.runsIn === "cloud" ? { cloud: true as const } : {}),
      ...(thread.model !== undefined ? { model: modelWords(thread.model) } : {}),
    };
    return {
      key: `line:${thread.sessionId}`,
      ...lineState(thread, index + 1, now, rows),
      ...titleAndFixing(
        title,
        false,
        thread.project,
        names,
        thread.skill !== "" ? roleNameFor(thread.skill, rows) : undefined,
      ),
      project: thread.project,
      steps: thread.worked === true && stage !== undefined ? stepsOf([stage], stage, rows) : [],
      links: {},
      sessionId: thread.sessionId,
      since: thread.since,
      noDesk,
    };
  });
}

/** What a published release adds to the row it finished, found by the row's key. */
function publishedOf(features: readonly FeatureView[], key: string): FeatureView["published"] {
  return features.find((f) => `feature:${f.project}/${f.name}` === key)?.published;
}

/**
 * The row as the Archive shows it once its release is published: "Published v0.17.0", links to the release and the
 * thread, and nothing to approve, allow or clear.
 */
function finishedRow(row: PanelRow, release: NonNullable<FeatureView["published"]>): PanelRow {
  const { approve: _approve, ask: _ask, ...rest } = row;
  const thread = row.links.thread;
  return {
    ...rest,
    stateWords: publishedWords(release.version),
    links: {
      ...(thread !== undefined ? { thread } : {}),
      // Only a secure address is ever linked, whatever the record holds.
      ...(release.link?.startsWith("https://") === true ? { release: release.link } : {}),
    },
  };
}

export type PhaseCounts = Readonly<Record<RowPhase, number>>;

/** How many of the rows are in each phase. */
export function countPhases(rows: readonly PanelRow[]): PhaseCounts {
  const count = (phase: RowPhase): number => rows.filter((r) => r.phase === phase).length;
  return {
    needs: count("needs"),
    working: count("working"),
    silent: count("silent"),
    review: count("review"),
    between: count("between"),
    seat: count("seat"),
    answered: count("answered"),
    idle: count("idle"),
    chat: count("chat"),
  };
}

/** The words for each count, in the order they are said. "Needs you" and "idle" are left out: see phaseWords. */
const PHASE_WORDS: readonly (readonly [(counts: PhaseCounts) => number, string])[] = [
  [(c) => c.working, "working"],
  [(c) => c.review, "in review"],
  [(c) => c.between, "between steps"],
  [(c) => c.seat, "waiting"],
  [(c) => c.silent, "no news"],
  [(c) => c.answered, "answered"],
];

/**
 * What the rows are doing in plain words, such as ["2 working", "3 in review", "1 waiting for a seat"]. A phase
 * with no rows is not said. "Needs you" has its own place in the header and the top line, and idle rows and
 * chats are not work in progress, so neither appears here.
 */
export const phaseWords = (counts: PhaseCounts): string[] =>
  PHASE_WORDS.flatMap(([of, words]) => (of(counts) > 0 ? [`${String(of(counts))} ${words}`] : []));

/** The counts of every group added together, for the top line. */
export const panelCounts = (panel: ThreadPanel): PhaseCounts =>
  countPhases(panel.groups.flatMap((g) => g.rows));

/**
 * How many threads work or have replied with no desk (show-working-threads-without-desk): the room's label. A thread
 * that has done no work yet is waiting, not counted; one that asks is Needs you, not counted.
 */
export const noDeskCount = (panel: ThreadPanel): number =>
  panel.groups.reduce(
    (n, g) =>
      n +
      g.rows.filter((r) => r.noDesk !== undefined && (r.phase === "working" || r.phase === "answered"))
        .length,
    0,
  );

/** The one rule for "working": a row drawn as working. The group headers and the top line both count with it. */
export const isWorkingRow = (row: PanelRow): boolean => row.state === "working";

/** Every row shown as working across all projects, for the top line: threads, not the teammates holding them. */
export const workingIn = (panel: ThreadPanel): number => panel.groups.reduce((n, g) => n + g.working, 0);

/**
 * Adds the row's pull request lines and their statuses. Only quiet facts on the row: they are never read by the
 * counts. A row that is on her list as something to look at says "Ready to merge" in its own line, instead of a chip
 * on each line, only when every open pull request is ready; with two or more open it is one ask, "Look at these N".
 */
function withHealth(
  row: PanelRow,
  facts: PullRequestFacts,
  health: ReadonlyMap<string, PullRequestHealthStatus>,
  readAt: ReadonlyMap<string, number>,
  now: number,
  unread: UnreadLookup,
): PanelRow {
  const { pullRequestRefs: refs, ...rest } = row;
  if (refs === undefined) return row;
  const lines = pullRequestLines(
    refs,
    facts,
    health,
    (key) => (health.get(key) === "running" ? minutesBehind(readAt.get(key), now) : undefined),
    unread,
  );
  const newest = lines.open[0];
  // "Show me" and the badge open the newest open pull request; with none open the row keeps the link it had.
  const links =
    newest === undefined
      ? rest.links
      : {
          ...rest.links,
          pullRequest: {
            href: pullRequestUrl(newest.ref) ?? "",
            badge: pullRequestBadge(newest.ref) ?? "",
            key: newest.ref.toLowerCase(),
          },
        };
  const onHerList = rest.state === "needs" && rest.approvalStep !== undefined;
  const everyReady = lines.open.length > 0 && lines.open.every((l) => l.status === "ready");
  // A row waiting on her for a question or an approval keeps that line; every other row says "Ready to merge".
  const sayReady = everyReady && rest.state !== "needs";
  return {
    ...rest,
    links,
    pullRequestLines: lines,
    ...(newest?.status !== undefined ? { health: newest.status } : {}),
    ...(newest?.readMinutes !== undefined ? { healthReadMinutes: newest.readMinutes } : {}),
    ...(sayReady ? { readyToMerge: true as const } : {}),
    ...(!everyReady && onHerList && lines.open.length >= 2 ? { lookAt: lines.open.length } : {}),
  };
}

/** Every project once, with the rows in it ordered: waiting on you, working, quiet, then waiting for a teammate. */
export function buildThreadPanel({
  rows,
  features,
  threads,
  names,
  aliases = {},
  now,
  pullRequestFacts = NO_FACTS,
  pullRequestHealth = NO_HEALTH,
  pullRequestReadAt = NO_READ_AT,
  pullRequestUnread = NO_UNREAD,
  releases,
  agentVersions = {},
}: ThreadPanelInput): ThreadPanel {
  const cards = releases === undefined ? undefined : [...releases.open, ...releases.held, ...releases.done];
  const every: PanelRow[] = [
    ...features.map((f) => featureRow(f, rows, now, cards, agentVersions)),
    ...threads.lone.map((t) => loneRow(t, rows, now, names, agentVersions)),
    ...lineRows(threads, rows, now, names),
    ...(threads.chats ?? []).map(chatRow),
  ];
  const held = new Set(every.flatMap((r) => (r.holder === undefined ? [] : [r.holder.agentId])));
  const group = (r: AgentRow) => STATUS[r.state].group;
  every.push(
    ...rows
      .filter(
        (r) =>
          !held.has(r.agentId) &&
          (group(r) === "needs-you" || group(r) === "working" || group(r) === "for-you"),
      )
      .map((r) => agentRow(r, rows)),
  );
  // One shared rule decides what is still open; archived rows leave the groups and every count (they stay listed).
  const candidates = candidatesOf(features, threads, rows, every, {
    facts: pullRequestFacts,
    health: pullRequestHealth,
    unread: pullRequestUnread,
  });
  const split = openItems(
    every.map((r) => candidates.get(r.key) ?? { key: r.key, waiting: false }),
    now,
    pullRequestFacts,
  );
  const archivedKeys = new Map(split.archived.map((a) => [a.item.key, a]));
  const all = every
    .filter((r) => !archivedKeys.has(r.key))
    .map((r) =>
      withHealth(r, pullRequestFacts, pullRequestHealth, pullRequestReadAt, now, pullRequestUnread),
    );
  const archived: ArchivedRow[] = every.flatMap((r) => {
    const found = archivedKeys.get(r.key);
    if (found === undefined) return [];
    const release = found.reason === "published" ? publishedOf(features, r.key) : undefined;
    return [
      {
        row: release === undefined ? r : finishedRow(r, release),
        reason: found.reason,
        at: found.at,
        ...(found.after !== undefined ? { after: found.after } : {}),
      },
    ];
  });
  archived.sort((a, b) => b.at - a.at || a.row.key.localeCompare(b.row.key));
  const byProject = new Map<string, PanelRow[]>();
  for (const r of all) {
    const project = shownUnder(r.project, aliases);
    byProject.set(project, [...(byProject.get(project) ?? []), r]);
  }
  const groups = [...byProject.entries()].map(([project, list]): ProjectGroup => {
    const sorted = [...list].sort(
      (a, b) =>
        // A thread with no role holds a place and waits for a choice: it sits last, after real work.
        Number(a.roleMissing === true) - Number(b.roleMissing === true) ||
        RANK[a.state] - RANK[b.state] ||
        (a.since ?? Number.MAX_SAFE_INTEGER) - (b.since ?? Number.MAX_SAFE_INTEGER) ||
        a.key.localeCompare(b.key),
    );
    return {
      project,
      name: projectLabel(project, names),
      waiting: sorted.filter((r) => r.state === "needs").length,
      working: sorted.filter(isWorkingRow).length,
      counts: countPhases(sorted),
      rows: sorted,
    };
  });
  groups.sort(
    (a, b) => b.waiting - a.waiting || a.name.localeCompare(b.name) || a.project.localeCompare(b.project),
  );

  const holding = new Set(all.flatMap((r) => (r.holder === undefined ? [] : [r.holder.agentId])));
  const free = rows
    .filter((r) => STATUS[r.state].group === "free" && !holding.has(r.agentId))
    .map((r) => ({ agentId: r.agentId, name: nameOf(r), role: teammateRole(r, rows) }));
  return { groups, free, archived };
}

/** The groups the filter shows; an empty choice shows every project. */
export function visibleGroups(
  groups: readonly ProjectGroup[],
  chosen: readonly string[],
  aliases: ProjectAliases = {},
): ProjectGroup[] {
  // A choice made before two projects were joined still finds the joined group.
  const keys = chosen.map((key) => shownUnder(key, aliases));
  return chosen.length === 0 ? [...groups] : groups.filter((g) => keys.includes(g.project));
}

/**
 * Who and what the Archive holds, for everything that counts or lights up (header, tab, lantern, N key): a
 * teammate is archived only when no open row of theirs still waits on you, so one live ask is never silenced.
 */
export function archivedSets(panel: ThreadPanel): {
  readonly agents: ReadonlySet<string>;
  readonly keys: ReadonlySet<string>;
} {
  const live = new Set(
    panel.groups.flatMap((g) =>
      g.rows.flatMap((r) => (r.state === "needs" && r.holder !== undefined ? [r.holder.agentId] : [])),
    ),
  );
  return {
    agents: new Set(
      panel.archived.flatMap((a) =>
        a.row.holder !== undefined && !live.has(a.row.holder.agentId) ? [a.row.holder.agentId] : [],
      ),
    ),
    keys: new Set(panel.archived.map((a) => a.row.key)),
  };
}
