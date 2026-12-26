import { isLoopbackUrl, type Probe } from "@parks-and-recs/core";
import type { FetchLike } from "./local-writer.ts";

const PROBE_TIMEOUT_MS = 2_000;
const PROBE_EVERY_MS = 30_000;

export interface LocalHealthOptions {
  readonly fetch: FetchLike;
  readonly url: string;
  readonly model: string;
  readonly now: () => number;
}

/**
 * Asks the local service whether it answers and has the chosen model (`GET /v1/models`, 2 s limit). It never
 * changes anything on the service. Looks again on its own at most every 30 s, and always when the owner presses
 * Check or turns the switch on.
 */
export class LocalHealth {
  readonly #options: LocalHealthOptions;
  #last: Probe | undefined;
  #at = Number.NEGATIVE_INFINITY;
  #running: Promise<Probe> | undefined;

  constructor(options: LocalHealthOptions) {
    this.#options = options;
  }

  /** When the last check ran (milliseconds), or undefined before any. */
  checkedAt(): number | undefined {
    return this.#last === undefined ? undefined : this.#at;
  }

  /** What the last check found, or undefined before any. */
  current(): Probe | undefined {
    return this.#last;
  }

  /** A check now (joins one already running). */
  check(): Promise<Probe> {
    this.#running ??= this.#probe().finally(() => {
      this.#running = undefined;
    });
    return this.#running;
  }

  /** A check only when the last one is older than 30 s. */
  async refreshIfStale(): Promise<void> {
    if (this.#options.now() - this.#at >= PROBE_EVERY_MS) await this.check();
  }

  async #probe(): Promise<Probe> {
    const { fetch, url, model, now } = this.#options;
    let found: Probe;
    if (!isLoopbackUrl(url)) found = { state: "refused" };
    else {
      try {
        const response = await fetch(`${url.replace(/\/+$/, "")}/v1/models`, {
          signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
          redirect: "error",
        });
        if (!response.ok) found = { state: "down" };
        else {
          const data = (await response.json()) as { data?: readonly { id?: unknown }[] };
          const listed = (data.data ?? []).some((entry) => entry.id === model);
          found = listed ? { state: "ready" } : { state: "model_missing", model };
        }
      } catch {
        found = { state: "down" };
      }
    }
    this.#last = found;
    this.#at = now();
    return found;
  }
}
