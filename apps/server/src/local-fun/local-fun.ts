import {
  chipState,
  type ChipState,
  type LocalFunSettings,
  type LocalMode,
  type Probe,
  type Trouble,
} from "@parks-and-recs/core";
import { localDay } from "@parks-and-recs/core";
import type { LocalCalls } from "./local-calls.ts";
import type { LocalSettings } from "./local-settings.ts";

/** Check pressed again sooner than this gives the earlier answer, so a held button cannot hammer the service. */
const CHECK_EVERY_MS = 2_000;
/** After a call ran out of time or gave nothing usable, the office leaves the model alone this long (Check ends it). */
const TROUBLE_MS = 5 * 60_000;

/** The part of `LocalHealth` the service uses. */
export interface HealthPort {
  current(): Probe | undefined;
  check(): Promise<Probe>;
  refreshIfStale(): Promise<void>;
  /** When the last check ran, if any has. */
  checkedAt(): number | undefined;
}

export interface LocalFunDeps {
  readonly settings: LocalSettings;
  readonly health: HealthPort;
  readonly calls: LocalCalls;
  /** Most local lines per day, for the whole office. */
  readonly dailyCap: number;
  /** The chosen model's name, shown on the card (not a secret). */
  readonly model: string;
  readonly now: () => number;
  /** Tells every window something changed. */
  readonly changed: () => void;
}

/** What the Control tower card shows. Words and numbers only. */
export interface LocalFunView {
  readonly on: boolean;
  readonly mode: LocalMode;
  readonly choices: boolean;
  readonly countRequests: boolean;
  readonly chip: ChipState;
  /** Why the chip says Not available, when it does. */
  readonly reason?: Probe["state"] | Trouble | undefined;
  /** Lines the local model wrote today. */
  readonly today: number;
  readonly cap: number;
  /** The chosen model's name. */
  readonly model: string;
  /** When the service was last checked (milliseconds), once it has been. */
  readonly checkedAt?: number | undefined;
}

/**
 * Everything the office knows about Local fun on this computer: the owner's switches, what the last check found,
 * today's count and the one-slot rule. The writers ask it `available()` before every call and wrap the call in
 * `run()`, so there is never more than one local request at a time, and never more than the daily cap.
 */
export class LocalFun {
  readonly #deps: LocalFunDeps;
  #writing = false;
  #trouble: { readonly kind: Trouble; readonly at: number } | undefined;
  #lastCheckAt: number | undefined;
  /** The switches, read from the file once: office life asks every simulated second, which must not touch the disk. */
  #settings: LocalFunSettings | undefined;

  constructor(deps: LocalFunDeps) {
    this.#deps = deps;
  }

  settings(): LocalFunSettings {
    this.#settings ??= this.#deps.settings.read();
    return this.#settings;
  }

  #today(): string {
    return localDay(new Date(this.#deps.now()));
  }

  available(): boolean {
    const { on } = this.settings();
    if (!on || this.#writing) return false;
    if (this.#deps.health.current()?.state !== "ready") return false;
    if (this.#troubled() !== undefined) return false;
    return this.#deps.calls.countOn(this.#today()) < this.#deps.dailyCap;
  }

  /** Refreshes what the last check found when it is old (at most every 30 s); never throws. */
  refresh(): void {
    if (!this.settings().on) return;
    void this.#deps.health.refreshIfStale().then(this.#deps.changed, () => undefined);
  }

  /** The reason the service is being left alone, while it is. */
  #troubled(): Trouble | undefined {
    if (this.#trouble === undefined) return undefined;
    return this.#deps.now() - this.#trouble.at < TROUBLE_MS ? this.#trouble.kind : undefined;
  }

  /**
   * Runs one local request in the one slot; a call that returns is counted, one that fails is not. A call that ran
   * out of time, or whose answer `usable` turns down, is remembered as the reason the card gives; a good answer
   * clears it. Any other failure is left to the next check of the service.
   */
  async run<T>(call: () => Promise<T>, usable: (result: T) => boolean = () => true): Promise<T> {
    this.#writing = true;
    this.#deps.changed();
    try {
      const result = await call();
      this.#deps.calls.record(this.#today(), "line");
      this.#trouble = usable(result) ? undefined : { kind: "unusable", at: this.#deps.now() };
      return result;
    } catch (error) {
      if (error instanceof Error && error.name === "TimeoutError") {
        this.#trouble = { kind: "slow", at: this.#deps.now() };
      }
      throw error;
    } finally {
      this.#writing = false;
      this.#deps.changed();
    }
  }

  /** The owner's switches. Turning on looks at the service straight away; turning off needs nothing. */
  async change(patch: Partial<LocalFunSettings>): Promise<void> {
    const next = { ...this.settings(), ...patch };
    this.#deps.settings.write(next);
    this.#settings = this.#deps.settings.read();
    if (patch.on === true) await this.#deps.health.check();
    this.#deps.changed();
  }

  /** The Check button. Pressed again within two seconds, it gives the answer it already has. */
  async check(): Promise<Probe> {
    const now = this.#deps.now();
    const recent = this.#lastCheckAt !== undefined && now - this.#lastCheckAt < CHECK_EVERY_MS;
    const known = this.#deps.health.current();
    if (recent && known !== undefined) return known;
    this.#lastCheckAt = now;
    this.#trouble = undefined; // looking again is how the owner gives it another chance
    const probe = await this.#deps.health.check();
    this.#deps.changed();
    return probe;
  }

  view(): LocalFunView {
    const settings = this.settings();
    const probe = this.#deps.health.current();
    const trouble = this.#troubled();
    const chip = chipState({ on: settings.on, probe, writing: this.#writing, trouble });
    return {
      ...settings,
      chip,
      ...(chip === "unavailable" ? { reason: probe?.state === "ready" ? trouble : probe?.state } : {}),
      today: this.#deps.calls.countOn(this.#today()),
      cap: this.#deps.dailyCap,
      model: this.#deps.model,
      ...(this.#deps.health.checkedAt() !== undefined ? { checkedAt: this.#deps.health.checkedAt() } : {}),
    };
  }
}
