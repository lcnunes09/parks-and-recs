import {
  nextFrame,
  startFrame,
  tickOf,
  type DaySettings,
  type LifeFrame,
  type LifeInput,
  type Lived,
} from "@parks-and-recs/core";

export interface LifeHostDeps {
  /** The computer's clock in milliseconds. Injected so tests move time by hand. */
  readonly now: () => number;
  /** Runs `run` after `ms`; returns how to cancel it. `setTimeout` in the office. */
  readonly later: (run: () => void, ms: number) => () => void;
  /** The text this office's days are seeded from (see `daySeed`). */
  readonly officeSeed: string;
  readonly settings: DaySettings;
  /** Hears each second as it is lived (for the page and the chat). */
  readonly onSecond?: (lived: Lived) => void;
}

/**
 * Runs office life in the office, once a second, on whole seconds of real time. It only orders the inputs and
 * calls the pure `nextFrame` (Single Responsibility); clock and timer are injected (Dependency Inversion). Every
 * page then shows this one office instead of inventing its own.
 */
export class LifeHost {
  private readonly deps: LifeHostDeps;
  private current: LifeFrame;
  private pending: LifeInput[] = [];
  private cancel: (() => void) | undefined;

  constructor(deps: LifeHostDeps) {
    this.deps = deps;
    this.current = startFrame(tickOf(deps.now()), deps.officeSeed, deps.settings);
  }

  /** The office as of the last second lived. */
  frame(): LifeFrame {
    return this.current;
  }

  /** How many inputs are waiting for their second. */
  waitingInputs(): number {
    return this.pending.length;
  }

  start(): void {
    this.schedule();
  }

  stop(): void {
    this.cancel?.();
    this.cancel = undefined;
  }

  /**
   * Something happened. It is applied in the second it happened. One that arrives after its second was lived is,
   * for now, applied in the next second (task 2.2 replaces this with a replay from a saved moment).
   */
  add(input: LifeInput): void {
    const firstOpen = this.current.tick * 1000;
    this.pending.push(input.at < firstOpen ? { ...input, at: firstOpen } : input);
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

  /** Lives every second up to now: a busy computer's late timer must not make the office fall behind. */
  private catchUp(): void {
    const target = tickOf(this.deps.now());
    while (this.current.tick < target) {
      const lived = nextFrame(this.current, this.pending, this.deps.settings);
      this.current = lived.frame;
      const open = this.current.tick * 1000;
      this.pending = this.pending.filter((input) => input.at >= open);
      this.deps.onSecond?.(lived);
    }
  }
}
