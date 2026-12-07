import { WorkTally, type WorkView } from "@parks-and-recs/core";
import type { EventBus } from "../bus/event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import type { EventLog } from "../event-log/event-log.ts";

export interface WorkTokensDeps {
  readonly log: EventLog;
  readonly bus: EventBus<OfficeMessage>;
  /** Today on this computer's clock, "YYYY-MM-DD". */
  readonly today: () => string;
  /** Runs `run` once after `ms`; returns a cancel. Injected so tests fire it by hand. */
  readonly later: (run: () => void, ms: number) => () => void;
}

/** Windows hear about new counts at most once a second: a busy session ends many turns in a row. */
const NOTIFY_EVERY_MS = 1_000;

/**
 * The office's work-token counts (show-work-tokens). Like the projection, it is rebuilt from the history on start
 * and then follows new notes, so a restart shows the same figures and needs no table of its own.
 */
export class WorkTokens {
  private readonly deps: WorkTokensDeps;
  private readonly tally = new WorkTally();
  private unsubscribe: (() => void) | undefined;
  private pending = false;
  private shownDay: string;

  constructor(deps: WorkTokensDeps) {
    this.deps = deps;
    this.shownDay = deps.today();
  }

  start(): void {
    for (const event of this.deps.log.replay()) this.tally.add(event);
    this.unsubscribe = this.deps.bus.subscribe((message) => {
      if (message.kind !== "event_recorded" || message.event.usage === undefined) return;
      this.tally.add(message.event);
      this.notifySoon();
    });
  }

  stop(): void {
    this.unsubscribe?.();
    this.unsubscribe = undefined;
  }

  /** Today and this week per agent, and the last seven days. */
  view(): WorkView {
    return this.tally.view(this.deps.today());
  }

  /** Called by the office's ticker: at midnight, windows get the new day's figures. */
  tick(): void {
    const today = this.deps.today();
    if (today === this.shownDay) return;
    this.shownDay = today;
    this.deps.bus.publish({ kind: "work_changed" });
  }

  private notifySoon(): void {
    if (this.pending) return;
    this.pending = true;
    this.deps.later(() => {
      this.pending = false;
      this.deps.bus.publish({ kind: "work_changed" });
    }, NOTIFY_EVERY_MS);
  }
}
