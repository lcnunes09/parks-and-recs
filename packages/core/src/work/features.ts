import type { AgentEvent } from "../events/index.ts";
import {
  applyEvent,
  emptyEngineState,
  seatedSessionsFrom,
  type Clock,
  type EngineState,
  type Roster,
  type SeatSegment,
  type SessionState,
} from "../state/index.ts";
import { KIND_TO_STAGE, nextStage, STAGES, type Stage } from "./stages.ts";

/** The owner's tap that a stage of a feature is approved. Recorded by the office, never inferred from a note. */
export interface FeatureApproval {
  readonly project: string;
  readonly feature: string;
  readonly stage: Stage;
  /** When she tapped, in milliseconds since the epoch. */
  readonly at: number;
}

/** One of a feature's four steps. */
export interface FeatureStep {
  readonly stage: Stage;
  /** Whether work was ever seen in this stage. */
  readonly seen: boolean;
  /** The teammate who worked here most recently, when work was seen. */
  readonly teammate?: string;
  /** Whether someone is working here right now. */
  readonly working: boolean;
}

/** A feature of a project, where it is and what it waits for. */
export interface FeatureView {
  readonly project: string;
  readonly name: string;
  /** Where work was last seen; absent when only the owner's naming says it exists and no stage was seen. */
  readonly stage?: Stage;
  readonly steps: readonly FeatureStep[];
  /** The teammates working on it right now (agent ids). */
  readonly working: readonly string[];
  /** The stage whose work is finished and waits for the owner's approval. */
  readonly waiting?: Stage;
  /** The stage that is approved to start and has nobody on it yet. */
  readonly readyFor?: Stage;
  /** When work was last seen on the feature, in milliseconds since the epoch. */
  readonly lastSeenAt: number;
}

/** One piece of work seen on a feature. */
interface Sighting {
  readonly stage: Stage;
  readonly at: number;
  readonly teammate: string;
  readonly active: boolean;
}

/**
 * What a session shows about its feature: the stage of each phase its thread went through, each credited to the
 * teammate who held the thread then (seat-threads-by-role), and the review it asked for, if any.
 */
function sightingsOf(
  session: SessionState,
  teammate: string,
  segments: readonly SeatSegment[],
  endsAt: number,
  nowMs: number,
): readonly Sighting[] {
  const out: Sighting[] = [];
  const phases = session.phases ?? [];
  const reviewed = session.reviewStartedAt;
  phases.forEach((phase, index) => {
    const stage = KIND_TO_STAGE.get(phase.kind);
    if (stage === undefined) return;
    const last = index === phases.length - 1;
    const next = phases[index + 1];
    // Once the thread hands work to the reviewer, its later notes are the review's, not more of the branch's stage.
    const lastAt = reviewed === undefined ? session.lastEventAt : reviewed - 1;
    out.push({
      stage,
      at: next === undefined ? lastAt : next.at - 1,
      teammate: segments.at(index)?.agentId ?? teammate,
      active: last && reviewed === undefined && endsAt > nowMs,
    });
  });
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

/** The latest sighting in a stage (ties go to the teammate id, so the answer never depends on arrival order). */
const latest = (list: readonly Sighting[]): Sighting | undefined =>
  [...list].sort((a, b) => b.at - a.at || a.teammate.localeCompare(b.teammate))[0];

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
): FeatureView {
  const inStage = (stage: Stage) => sightings.filter((s) => s.stage === stage);
  const steps: FeatureStep[] = STAGES.map((stage) => {
    const here = inStage(stage);
    const last = latest(here);
    return {
      stage,
      seen: here.length > 0,
      ...(last !== undefined ? { teammate: last.teammate } : {}),
      working: here.some((s) => s.active),
    };
  });

  // The stage is the one worked in most recently; a tie goes to the later stage.
  const current = [...sightings].sort(
    (a, b) => b.at - a.at || STAGES.indexOf(b.stage) - STAGES.indexOf(a.stage),
  )[0]?.stage;
  const base = { project, name, steps, working: workers, lastSeenAt };
  if (current === undefined) return base;

  const finished = !inStage(current).some((s) => s.active);
  const stageAt = latest(inStage(current))?.at ?? 0;
  // A tap counts only if no work came back to the stage after it.
  const approved = approvals.some(
    (a) => a.project === project && a.feature === name && a.stage === current && a.at >= stageAt,
  );
  const next = nextStage(current);
  return {
    ...base,
    stage: current,
    ...(finished && next !== undefined && !approved ? { waiting: current } : {}),
    ...(finished && next !== undefined && approved ? { readyFor: next } : {}),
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
): FeatureView[] {
  const nowMs = clock.now().getTime();
  const groups = new Map<
    string,
    { project: string; name: string; sightings: Sighting[]; workers: Set<string> }
  >();
  for (const { agentId, session, segments } of seatedSessionsFrom(engine, clock, roster, names)) {
    const { state } = session;
    if (state.feature === undefined) continue;
    const key = JSON.stringify([state.project, state.feature]);
    const group = groups.get(key) ?? {
      project: state.project,
      name: state.feature,
      sightings: [],
      workers: new Set<string>(),
    };
    const sightings = sightingsOf(state, agentId, segments ?? [], session.endsAt, nowMs);
    group.sightings.push(...sightings);
    // Working now: the thread's own teammate while it is live, and the reviewer while a hand-off is open.
    const live = session.endsAt > nowMs && state.state !== "idle" && state.state !== "done";
    if (live) group.workers.add(agentId);
    if (sightings.some((s) => s.stage === "review" && s.active)) group.workers.add("reviewer");
    groups.set(key, group);
  }
  return [...groups.values()]
    .map((g) =>
      viewOf(
        g.project,
        g.name,
        g.sightings,
        [...g.workers].sort(),
        approvals,
        Math.max(0, ...g.sightings.map((s) => s.at)),
      ),
    )
    .sort((a, b) => a.project.localeCompare(b.project) || a.name.localeCompare(b.name));
}

/** The same answer from a list of notes, for tests and replays. */
export function deriveFeatures(
  events: Iterable<AgentEvent>,
  clock: Clock,
  roster: Roster,
  approvals: readonly FeatureApproval[] = [],
  names: ReadonlyMap<string, string> = new Map(),
): FeatureView[] {
  let engine = emptyEngineState();
  for (const event of events) engine = applyEvent(engine, event);
  return featuresFrom(engine, clock, roster, approvals, names);
}
