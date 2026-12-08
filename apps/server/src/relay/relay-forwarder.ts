import type { AgentEvent } from "@parks-and-recs/core";
import { failureDelay, unavailable } from "./backoff.ts";
import type { RelaySettings } from "./relay-collector.ts";
import { repeat } from "./repeat.ts";
import type { Sharing } from "./sharing.ts";

/** Notes per request: the relay takes at most this many at once. */
export const BATCH = 20;
/**
 * How long notes wait to be sent together. Short enough that other computers see them within seconds, long enough
 * that a busy hour makes one request every few seconds, not one every second (the relay's free plan counts requests).
 */
export const FLUSH_DELAY_MS = 3_000;
/** When the relay cannot be reached, wait longer before trying again. */
export const ERROR_DELAY_MS = 30_000;
/** A note older than this is dropped rather than sent late: by then it would only confuse the other offices. */
export const MAX_AGE_MS = 5 * 60_000;

export interface RelayForwarderDeps {
  readonly sharing: Sharing;
  /** Sends one batch. Rejects when the relay cannot take it now, so it is tried again. */
  readonly send: (notes: object[]) => Promise<void>;
  readonly now: () => number;
}

/**
 * Sends this computer's own notes to your relay, so your other offices show them too (one-office design,
 * "Every office both sends and collects"). Best-effort: it never slows the office down, and a relay outage
 * only delays other computers. It waits until the office has checked that no other computer uses its name.
 */
export class RelayForwarder {
  private readonly deps: RelayForwarderDeps;
  private queue: { readonly at: number; readonly note: object }[] = [];
  private state: "waiting" | "sharing" | "refused" = "waiting";
  private failures = 0;

  constructor(deps: RelayForwarderDeps) {
    this.deps = deps;
  }

  /** Takes a note this computer's hooks sent. Notes from other computers or the cloud are never sent on. */
  enqueue(event: AgentEvent): void {
    if (this.state === "refused" || event.device !== undefined || event.runsIn === "cloud") return;
    // The topic is your words: it never leaves this computer.
    const { topic: _topic, ...note } = event;
    const { device, installId } = this.deps.sharing;
    this.queue.push({ at: this.deps.now(), note: { ...note, device, installId } });
  }

  /** The office caught up with the relay and nobody else uses this name: start sending. */
  allow(): void {
    if (this.state === "waiting") this.state = "sharing";
  }

  /** Another computer uses this name: never send. */
  refuse(): void {
    this.state = "refused";
    this.queue = [];
  }

  /** Sends one batch and says how long to wait before the next try, in milliseconds. */
  async flushOnce(): Promise<number> {
    const oldest = this.deps.now() - MAX_AGE_MS;
    this.queue = this.queue.filter((entry) => entry.at >= oldest);
    if (this.state !== "sharing" || this.queue.length === 0) return FLUSH_DELAY_MS;

    const batch = this.queue.slice(0, BATCH);
    try {
      await this.deps.send(batch.map((entry) => entry.note));
    } catch (error) {
      this.failures += 1;
      return failureDelay(this.failures, error);
    }
    this.failures = 0;
    this.queue = this.queue.slice(batch.length);
    return this.queue.length > 0 ? 0 : FLUSH_DELAY_MS;
  }
}

/** Posts a batch over HTTPS with the computer key; gives up after a few seconds so a slow relay never piles up. */
export function postToRelay(
  settings: RelaySettings,
  sharing: Sharing,
  timeoutMs = 5_000,
): (notes: object[]) => Promise<void> {
  return async (notes) => {
    const response = await fetch(`${settings.url}/notes`, {
      method: "POST",
      headers: { authorization: `Bearer ${sharing.computerKey}`, "content-type": "application/json" },
      body: JSON.stringify(notes),
      signal: AbortSignal.timeout(timeoutMs),
    });
    // 400 means a note broke the relay's rules: sending it again would never work, so let it go.
    if (!response.ok && response.status !== 400) throw unavailable(response);
  };
}

/** Keeps sending until stopped. */
export function startForwarding(forwarder: RelayForwarder): { stop(): void } {
  return repeat(() => forwarder.flushOnce(), FLUSH_DELAY_MS);
}
