import {
  agentStatesFrom,
  applyEventInPlace,
  deciderSessions,
  type RunsIn,
  featuresFrom,
  type NewerAsk,
  type PublishRecord,
  threadBoardFrom,
  seatClosuresOf,
  withChosenRoles,
  withSeatClosures,
  type ThreadBoard,
  type FeatureApproval,
  type FeatureView,
  projectsHeard,
  type AgentDisplayState,
  type HeardProject,
  type Clock,
  type EngineState,
  type PullRequestRecord,
  type Roster,
  type SessionState,
} from "@parks-and-recs/core";
import type { EventBus } from "../bus/event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import type { EventLog } from "../event-log/event-log.ts";

export interface OfficeProjectionDeps {
  readonly log: EventLog;
  readonly bus: EventBus<OfficeMessage>;
  readonly clock: Clock;
  readonly roster: Roster;
  /** Plans everyone's desk after each picture of the office, extras included (bigger-office). Left out, nobody is planned. */
  readonly desks?: { refresh(agents: readonly AgentDisplayState[]): void };
  /** The owner's feature approvals and thread names (work-pipeline). Left out, there are none. */
  readonly featureNotes?: {
    approvals(): readonly FeatureApproval[];
    names(): ReadonlyMap<string, string>;
    /** The roles the owner chose for threads that named none, by thread. */
    roles?(): ReadonlyMap<string, string>;
    /** The pull requests the owner has merged ("owner/repo#12"): a merge approves the step that opened it. */
    merged?(): ReadonlySet<string>;
    /** Every pull request the office reads, so a row shows its thread's newest open one (cleanup-gaps). */
    records?(): readonly PullRequestRecord[];
    /** The releases the release door published, from its own record: a publish finishes the row that asked. */
    published?(): readonly PublishRecord[];
    /** The requests for a release that threads made and that are still on the desk. */
    asks?(): readonly NewerAsk[];
  };
}

/**
 * Keeps "what the office shows right now" in memory. It is rebuilt from the history on start, follows
 * new notes from the bus, and publishes `agent_changed` only for agents whose display actually changed,
 * so windows are not flooded with repeats. All decisions come from the pure core functions.
 */
/** What the office knows of a thread, as far as a release request needs. */
export interface ThreadFacts {
  readonly project: string;
  readonly role?: string;
  readonly threadId?: string;
  readonly lastEventAt: number;
}

export class OfficeProjection {
  private readonly deps: OfficeProjectionDeps;
  private readonly sessions = new Map<string, SessionState>();
  private readonly seenEventIds = new Set<string>();
  private readonly engine: EngineState = { sessions: this.sessions, seenEventIds: this.seenEventIds };
  private agents: readonly AgentDisplayState[] = [];
  private featureBoard: readonly FeatureView[] = [];
  private threadBoard: ThreadBoard = { lone: [], waiting: [] };
  private heard: readonly HeardProject[] = [];
  /** What windows were last told, with each time rounded down to the minute: seconds of chatter are not news. */
  private told = "";
  private unsubscribe: (() => void) | undefined;
  /** More than 0 while a batch of notes is being taken in: the picture is worked out once, when the batch ends. */
  private batching = 0;
  private refreshWanted = false;

  constructor(deps: OfficeProjectionDeps) {
    this.deps = deps;
  }

  start(): void {
    this.sessions.clear();
    this.seenEventIds.clear();
    for (const event of this.deps.log.replay()) {
      applyEventInPlace(this.sessions, this.seenEventIds, event);
    }
    this.agents = this.agentStates();
    this.featureBoard = this.featuresNow();
    this.threadBoard = this.threadsNow();
    this.agents = agentStatesFrom(this.engine, this.deps.clock, this.deps.roster);
    this.heard = projectsHeard(this.engine, this.deps.clock.now().getTime(), this.deps.roster);
    this.told = minuteKey(this.heard);
    this.deps.desks?.refresh(this.agents);
    this.unsubscribe = this.deps.bus.subscribe((message) => {
      if (message.kind !== "event_recorded") return;
      applyEventInPlace(this.sessions, this.seenEventIds, message.event);
      if (this.batching > 0) this.refreshWanted = true;
      else this.refresh();
    });
  }

  /**
   * Takes in many notes as one piece of work: each note still counts at once, but what to show is worked out a
   * single time at the end. Working it out per note grows with the number of threads, so a full page of notes from
   * the relay used to stop the whole office for many seconds.
   */
  batch<T>(run: () => T): T {
    this.batching += 1;
    try {
      return run();
    } finally {
      this.batching -= 1;
      if (this.batching === 0 && this.refreshWanted) {
        this.refreshWanted = false;
        this.refresh();
      }
    }
  }

  stop(): void {
    this.unsubscribe?.();
    this.unsubscribe = undefined;
  }

  /** The full current picture, for a window that just connected. */
  snapshot(): readonly AgentDisplayState[] {
    return this.agents;
  }

  /** Every feature the office has seen, with its stage and what it waits for (work-pipeline). */
  features(): readonly FeatureView[] {
    return this.featureBoard;
  }

  /** Open threads with no feature, and threads waiting in line (seat-threads-by-role). */
  threads(): ThreadBoard {
    return this.threadBoard;
  }

  /**
   * What the model rule needs about each teammate: what its deciding session reported, and which thread that is,
   * so an approval can reach the thread. Never anything the thread said.
   */
  modelFacts(): readonly {
    readonly agentId: string;
    readonly model?: string;
    readonly sessionId?: string;
    readonly project?: string;
    readonly runsIn?: RunsIn;
    readonly outsideTool?: string;
  }[] {
    const deciders = deciderSessions(this.seated(), this.deps.clock, this.deps.roster);
    return this.agents.map((agent) => {
      const sessionId = deciders.get(agent.agentId);
      return {
        agentId: agent.agentId,
        ...(agent.model === undefined ? {} : { model: agent.model }),
        ...(sessionId === undefined ? {} : { sessionId }),
        ...(agent.project === undefined ? {} : { project: agent.project }),
        ...(agent.runsIn === undefined ? {} : { runsIn: agent.runsIn }),
        ...(agent.outsideTool === undefined ? {} : { outsideTool: agent.outsideTool }),
      };
    });
  }

  /** The threads that have not ended: a thread approval lasts as long as its thread does. */
  liveSessionIds(): ReadonlySet<string> {
    return new Set(
      [...this.engine.sessions.values()].filter((s) => s.state !== "done").map((s) => s.sessionId),
    );
  }

  /** The session a teammate's card is about right now, so a feature name given on the card goes to the right thread. */
  sessionOf(agentId: string): string | undefined {
    return deciderSessions(this.seated(), this.deps.clock, this.deps.roster).get(agentId);
  }

  /** Whether the office has heard from this thread, so only a real thread can be given a role. */
  hasThread(sessionId: string): boolean {
    return [...this.engine.sessions.values()].some((session) => session.sessionId === sessionId);
  }

  /**
   * What the office has heard from a thread, for checking a release request's claim: its project, the role it
   * named (a teammate id) and when it was last heard. Never anything the thread said.
   */
  threadFacts(sessionId: string): ThreadFacts | undefined {
    const session = [...this.engine.sessions.values()].find((one) => one.sessionId === sessionId);
    if (session === undefined) return undefined;
    return {
      project: session.project,
      ...(session.role === undefined ? {} : { role: session.role.skill }),
      ...(session.threadId === undefined ? {} : { threadId: session.threadId }),
      lastEventAt: session.lastEventAt,
    };
  }

  /**
   * Where each session ran, for the Connections card: its project, whether it ran in the cloud, the name of the
   * environment and when it was last heard. Never anything the session said.
   */
  sessionSources(): readonly {
    project: string;
    runsIn?: string;
    cloudEnv?: string;
    lastEventAt: number;
    chat?: boolean;
    statedProject?: string;
  }[] {
    return [...this.engine.sessions.values()].map((session) => ({
      project: session.project,
      ...(session.runsIn === undefined ? {} : { runsIn: session.runsIn }),
      ...(session.cloudEnv === undefined ? {} : { cloudEnv: session.cloudEnv }),
      lastEventAt: session.lastEventAt,
      ...(session.chat === true ? { chat: true } : {}),
      ...(session.statedProject === undefined ? {} : { statedProject: session.statedProject }),
    }));
  }

  /**
   * The GitHub repositories named by the pull requests in the threads' notes ("owner/repo" only, newest thread first,
   * once each). The pull request reader may read these too, read-only (cleanup-gaps).
   */
  pullRequestRepos(): readonly string[] {
    const repos: string[] = [];
    const bySpeaking = [...this.engine.sessions.values()].sort((a, b) => b.lastEventAt - a.lastEventAt);
    for (const session of bySpeaking) {
      // Every pull request the thread reported, not only the last, so a row's other lines can be read too.
      const refs = session.pullRequests ?? (session.pullRequest === undefined ? [] : [session.pullRequest]);
      for (const ref of [...refs].reverse()) {
        const repo = ref.split("#")[0];
        if (repo !== undefined && !repos.some((r) => r.toLowerCase() === repo.toLowerCase()))
          repos.push(repo);
      }
    }
    return repos;
  }

  /**
   * Every pull request ("owner/repo#12") the threads reported, once each. The pull request reader looks up on its own
   * the ones that are not among the newest it lists (clear-stale-rows). Addresses only, never anything said.
   */
  pullRequestRefs(): readonly string[] {
    const refs = new Set<string>();
    for (const session of this.engine.sessions.values()) {
      for (const ref of session.pullRequests ??
        (session.pullRequest === undefined ? [] : [session.pullRequest]))
        refs.add(ref);
    }
    return [...refs];
  }

  /** The engine as the office shows it: the roles the owner chose are added to threads that named none, and the moment a thread's pull request ended is noted so its seat can go. */
  private seated(): EngineState {
    const chosen = withChosenRoles(this.engine, this.deps.featureNotes?.roles?.() ?? new Map());
    // A thread whose pull request ended lets go of its seat at once (free-seat-when-turn-ends).
    const records = this.deps.featureNotes?.records?.() ?? [];
    return withSeatClosures(chosen, seatClosuresOf(chosen.sessions.values(), records));
  }

  private agentStates(): AgentDisplayState[] {
    return agentStatesFrom(this.seated(), this.deps.clock, this.deps.roster, this.deps.featureNotes?.names());
  }

  private featuresNow(): FeatureView[] {
    const notes = this.deps.featureNotes;
    return featuresFrom(
      this.seated(),
      this.deps.clock,
      this.deps.roster,
      notes?.approvals(),
      notes?.names(),
      notes?.merged?.(),
      notes?.published?.(),
      notes?.asks?.(),
      notes?.records?.(),
    );
  }

  private threadsNow(): ThreadBoard {
    return threadBoardFrom(
      this.seated(),
      this.deps.clock,
      this.deps.roster,
      this.deps.featureNotes?.names(),
      this.deps.featureNotes?.records?.(),
    );
  }

  /** Every project with a note in the last 30 days, newest first (Projects tab). */
  projects(): readonly HeardProject[] {
    return this.heard;
  }

  /** Re-evaluates every agent at the current time and publishes the ones that changed. */
  refresh(): void {
    this.refreshProjects();
    const before = new Map(this.agents.map((agent) => [agent.agentId, JSON.stringify(agent)]));
    this.agents = this.agentStates();
    const board = this.featuresNow();
    if (JSON.stringify(board) !== JSON.stringify(this.featureBoard)) {
      this.featureBoard = board;
      this.deps.bus.publish({ kind: "features_changed", features: board });
    }
    const threads = this.threadsNow();
    if (JSON.stringify(threads) !== JSON.stringify(this.threadBoard)) {
      this.threadBoard = threads;
      this.deps.bus.publish({ kind: "threads_changed", threads });
    }
    for (const agent of this.agents) {
      if (before.get(agent.agentId) !== JSON.stringify(agent)) {
        this.deps.bus.publish({ kind: "agent_changed", agent });
      }
    }
    this.deps.desks?.refresh(this.agents);
    // An extra teammate whose thread is over leaves: windows are told they are free, with no extra left on them.
    const now = new Set(this.agents.map((agent) => agent.agentId));
    for (const agentId of before.keys()) {
      if (!now.has(agentId))
        this.deps.bus.publish({ kind: "agent_changed", agent: { agentId, state: "idle" } });
    }
  }

  /** Windows hear about projects only when the list or a project's last note (to the minute) changed. */
  private refreshProjects(): void {
    this.heard = projectsHeard(this.engine, this.deps.clock.now().getTime(), this.deps.roster);
    const key = minuteKey(this.heard);
    if (key === this.told) return;
    this.told = key;
    this.deps.bus.publish({ kind: "projects_changed", projects: this.heard });
  }
}

const MINUTE_MS = 60_000;

/** A comparable summary of the projects list with each time rounded down to the minute. */
const minuteKey = (projects: readonly HeardProject[]): string =>
  JSON.stringify(projects.map((p) => [p.name, Math.floor(p.lastNoteAt / MINUTE_MS)]));
