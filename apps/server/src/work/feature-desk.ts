import { STAGES, type FeatureApproval, type FeatureView, type Stage } from "@parks-and-recs/core";

export interface FeatureBook {
  approvals(): FeatureApproval[];
  approve(approval: FeatureApproval): void;
  names(): Map<string, string>;
  name(sessionId: string, feature: string, at: number): void;
  unname(sessionId: string): void;
}

export interface FeatureDeskDeps {
  readonly book: FeatureBook;
  /** The board as it is right now, so only a real ask can be approved. */
  readonly view: () => readonly FeatureView[];
  readonly now: () => number;
  /** Called after a change, so the office works out the board again and tells every window. */
  readonly changed: () => void;
}

/**
 * Your two things about features: approving a stage when it waits for you, and naming a thread that has no branch
 * topic. The office never decides either (work-pipeline): a tap is the only way a feature moves on.
 */
export class FeatureDesk {
  private readonly deps: FeatureDeskDeps;

  constructor(deps: FeatureDeskDeps) {
    this.deps = deps;
  }

  approvals(): readonly FeatureApproval[] {
    return this.deps.book.approvals();
  }

  names(): ReadonlyMap<string, string> {
    return this.deps.book.names();
  }

  /** Records your approval, but only for a stage that really waits for it (a stale or made-up tap does nothing). */
  approve(project: string, feature: string, stage: Stage): boolean {
    const waiting = this.deps
      .view()
      .some((f) => f.project === project && f.name === feature && f.waiting === stage);
    if (!waiting || !STAGES.includes(stage)) return false;
    this.deps.book.approve({ project, feature, stage, at: this.deps.now() });
    this.deps.changed();
    return true;
  }

  /** Names a thread's feature, or forgets the name when it is empty. */
  name(sessionId: string, feature: string | undefined): void {
    if (feature === undefined) this.deps.book.unname(sessionId);
    else this.deps.book.name(sessionId, feature, this.deps.now());
    this.deps.changed();
  }
}
