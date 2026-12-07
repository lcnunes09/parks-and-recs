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
  /** Called just before the office lives the next second(s): the moment to bring news in (see `setStatus`). */
  readonly beforeSecond?: () => void;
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
  /** The ids of today's inputs, so the same news heard twice (such as a note back from the relay) counts once. */
  private ids = new Set<string>();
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
   * would be had the news come on time. News from before today, or already heard, is ignored.
   */
  add(input: LifeInput): void {
    if (this.ids.has(input.id) || !this.keep(input)) return;
    this.relive(tickOf(input.at) + 1);
  }

  /**
   * Today's agent statuses, worked out again from every computer's work notes (see `statusInputs`). They replace
   * the ones kept, and the office relives from the earliest one that changed. So a note that arrives late, or a
   * computer back from sleep, ends up with the very same day as an office that knew all along.
   */
  setStatus(statuses: readonly LifeInput[]): void {
    const kept = [...this.inputs.values()].flat().filter((input) => input.kind === "status");
    const keyOf = (input: LifeInput) => JSON.stringify(input);
    const before = new Set(kept.map(keyOf));
    const today = statuses.filter((input) => tickOf(input.at) + 1 > this.dayStart);
    const after = new Set(today.map(keyOf));
    const changed = [
      ...kept.filter((input) => !after.has(keyOf(input))),
      ...today.filter((input) => !before.has(keyOf(input))),
    ];
    if (changed.length === 0) return;

    for (const [shownAt, list] of this.inputs) {
      this.inputs.set(
        shownAt,
        list.filter((input) => input.kind !== "status"),
      );
    }
    for (const input of kept) this.ids.delete(input.id);
    for (const input of today) if (!this.ids.has(input.id)) this.keep(input);
    this.relive(Math.min(...changed.map((input) => tickOf(input.at) + 1)));
  }

  /** Files an input under the second that first shows it; false if it is from before today. */
  private keep(input: LifeInput): boolean {
    const shownAt = tickOf(input.at) + 1;
    if (shownAt <= this.dayStart) return false;
    this.inputs.set(shownAt, [...(this.inputs.get(shownAt) ?? []), input]);
    this.ids.add(input.id);
    return true;
  }

  /** Goes back to the newest saved moment before `shownAt`, if that second was already lived, and lives to now. */
  private relive(shownAt: number): void {
    if (shownAt > this.current.tick) return;
    const restart = Math.max(...[...this.saved.keys()].filter((tick) => tick < shownAt));
    const target = this.current.tick;
    this.current = this.saved.get(restart) ?? this.current;
    for (const tick of this.saved.keys()) if (tick > restart) this.saved.delete(tick);
    this.liveTo(target, false);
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
    this.deps.beforeSecond?.();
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
      this.ids = new Set([...this.inputs.values()].flat().map((input) => input.id));
    }
    if (tick === this.dayStart || tick % SAVE_EVERY === 0) this.saved.set(tick, this.current);
    // The moment that just left the last ten minutes goes, unless it is one of the one-a-minute moments.
    const aged = tick - KEEP_FINE_SECONDS;
    if (aged !== this.dayStart && aged % KEEP_EVERY !== 0) this.saved.delete(aged);
  }
}
