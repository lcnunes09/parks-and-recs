import {
  nextFrame,
  startFrame,
  tickOf,
  type DaySettings,
  type LifeFrame,
  type LifeInput,
  type Lived,
} from "@parks-and-recs/core";

/** A saved moment every 10 seconds for the last 10 minutes, so most late news replays only a few seconds. */
const SAVE_EVERY = 10;
const KEEP_FINE_SECONDS = 600;
/** Before that, one a minute for the rest of the day, so even very late news never replays from midnight. */
const KEEP_EVERY = 60;
/** After a longer gap than this (a busy or sleeping computer), only the latest second is told to the page. */
const TELL_AT_MOST = 10;

export interface LifeHostDeps {
  /** The computer's clock in milliseconds. Injected so tests move time by hand. */
  readonly now: () => number;
  /** Runs `run` after `ms`; returns how to cancel it. `setTimeout` in the office. */
  readonly later: (run: () => void, ms: number) => () => void;
  /** The text this office's days are seeded from (see `daySeed`). */
  readonly officeSeed: string;
  readonly settings: DaySettings;
  /** What already happened today (see `statusInputs`), so a restarted office picks up where it was. */
  readonly history?: readonly LifeInput[];
  /** Hears each second as it is lived (for the page and the chat). */
  readonly onSecond?: (lived: Lived) => void;
}

/** The second at which the local day containing `ms` began (CLAUDE.md: the computer's own time zone). */
function dayStartOf(ms: number): number {
  return tickOf(new Date(ms).setHours(0, 0, 0, 0));
}

/**
 * Runs office life in the office, once a second, on whole seconds of real time. It orders the inputs, keeps
 * saved moments and replays from one when news arrives late, and calls the pure `nextFrame` for each second
 * (Single Responsibility); clock and timer are injected (Dependency Inversion). Every page then shows this one
 * office instead of inventing its own.
 */
export class LifeHost {
  private readonly deps: LifeHostDeps;
  private current: LifeFrame;
  private dayStart: number;
  /** Today's inputs, by the second whose frame first shows them: always kept, in case a replay needs them. */
  private inputs = new Map<number, LifeInput[]>();
  /** Saved moments of today, by second. The day's first frame is always one of them. */
  private saved = new Map<number, LifeFrame>();
  private cancel: (() => void) | undefined;

  constructor(deps: LifeHostDeps) {
    this.deps = deps;
    const now = deps.now();
    this.dayStart = dayStartOf(now);
    this.current = startFrame(this.dayStart, deps.officeSeed, deps.settings);
    this.saved.set(this.dayStart, this.current);
    for (const input of deps.history ?? []) this.keep(input);
    // "After an update": live today again from midnight, quietly, up to this second.
    this.liveTo(tickOf(now), false);
  }

  /** The office as of the last second lived. */
  frame(): LifeFrame {
    return this.current;
  }

  /** How many of today's inputs are kept. */
  keptInputs(): number {
    return [...this.inputs.values()].reduce((sum, list) => sum + list.length, 0);
  }

  /** How many saved moments are kept. */
  savedMoments(): number {
    return this.saved.size;
  }

  start(): void {
    this.schedule();
  }

  stop(): void {
    this.cancel?.();
    this.cancel = undefined;
  }

  /**
   * Something happened. It is applied in the second it happened. If that second was already lived, the office goes
   * back to the newest saved moment before it and lives the seconds since again, so it ends up exactly where it
   * would be had the news come on time. News from before today is ignored.
   */
  add(input: LifeInput): void {
    if (!this.keep(input)) return;
    const shownAt = tickOf(input.at) + 1;
    if (shownAt > this.current.tick) return;
    const restart = Math.max(...[...this.saved.keys()].filter((tick) => tick < shownAt));
    const target = this.current.tick;
    this.current = this.saved.get(restart) ?? this.current;
    for (const tick of this.saved.keys()) if (tick > restart) this.saved.delete(tick);
    this.liveTo(target, false);
  }

  /** Files an input under the second that first shows it; false if it is from before today. */
  private keep(input: LifeInput): boolean {
    const shownAt = tickOf(input.at) + 1;
    if (shownAt <= this.dayStart) return false;
    this.inputs.set(shownAt, [...(this.inputs.get(shownAt) ?? []), input]);
    return true;
  }

  private schedule(): void {
    const now = this.deps.now();
    this.cancel = this.deps.later(
      () => {
        this.catchUp();
        this.schedule();
      },
      1000 - (now % 1000),
    );
  }

  /**
   * Lives every second up to now: a busy computer's late timer must not make the office fall behind. After a long
   * gap only the latest second is told, so the chat does not fill with an hour of comings and goings at once.
   */
  private catchUp(): void {
    const target = tickOf(this.deps.now());
    if (target - this.current.tick > TELL_AT_MOST) this.liveTo(target - 1, false);
    this.liveTo(target, true);
  }

  private liveTo(target: number, tell: boolean): void {
    while (this.current.tick < target) {
      const tick = this.current.tick + 1;
      const lived = nextFrame(this.current, this.inputs.get(tick) ?? [], this.deps.settings);
      this.current = lived.frame;
      this.remember(tick);
      if (tell) this.deps.onSecond?.(lived);
    }
  }

  /** Saves this moment if it is one to keep, and lets go of moments and inputs the office no longer needs. */
  private remember(tick: number): void {
    const dayStart = dayStartOf(tick * 1000);
    if (dayStart !== this.dayStart) {
      // A new day: yesterday's moments and news are no longer needed.
      this.dayStart = dayStart;
      this.saved = new Map();
      this.inputs = new Map([...this.inputs].filter(([shownAt]) => shownAt > dayStart));
    }
    if (tick === this.dayStart || tick % SAVE_EVERY === 0) this.saved.set(tick, this.current);
    // The moment that just left the last ten minutes goes, unless it is one of the one-a-minute moments.
    const aged = tick - KEEP_FINE_SECONDS;
    if (aged !== this.dayStart && aged % KEEP_EVERY !== 0) this.saved.delete(aged);
  }
}
