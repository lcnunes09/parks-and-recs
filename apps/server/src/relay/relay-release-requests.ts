import type { ReleaseRequestStatus } from "@parks-and-recs/core";
import { failureDelay, unavailable } from "./backoff.ts";
import type { RelaySettings } from "./relay-collector.ts";
import type { RelayAsk } from "../release/release-asks.ts";

/** Ask about release requests this often while no line to the relay is open. */
export const RELEASE_REQUESTS_POLL_MS = 60_000;
/** With the line open, news arrives on it, so asking is only a safety net. */
export const RELEASE_REQUESTS_LISTENING_MS = 5 * 60_000;

const isAsk = (value: unknown): value is RelayAsk =>
  typeof value === "object" &&
  value !== null &&
  "seq" in value &&
  Number.isSafeInteger(value.seq) &&
  "id" in value &&
  typeof value.id === "string" &&
  "status" in value &&
  typeof value.status === "string" &&
  "at" in value &&
  Number.isSafeInteger(value.at);

export interface ReleaseRequestSyncDeps {
  readonly fetchRequests: (after: number) => Promise<unknown>;
  /** Handles the requests (opens cards, holds strangers). Rejecting means the number does not move on. */
  readonly take: (rows: readonly RelayAsk[]) => Promise<void>;
  readonly cursor: () => number;
  readonly setCursor: (seq: number) => void;
  readonly listening?: () => boolean;
}

/**
 * Reads the relay's release requests for this office, at start-up, when the line says there is news, and rarely
 * otherwise (the relay's free daily read allowance, kept in mind). The office only ever calls out: it opens no port.
 * The relay is not trusted: every request is checked again before anything opens.
 */
export class ReleaseRequestSync {
  readonly #deps: ReleaseRequestSyncDeps;
  #failures = 0;

  constructor(deps: ReleaseRequestSyncDeps) {
    this.#deps = deps;
  }

  /** One ask, and how long to wait before the next, in milliseconds. */
  async pollOnce(): Promise<number> {
    try {
      const page = await this.#deps.fetchRequests(this.#deps.cursor());
      const list =
        typeof page === "object" && page !== null && "requests" in page && Array.isArray(page.requests)
          ? (page.requests as unknown[])
          : undefined;
      if (list === undefined) throw new Error("not a list of requests");
      const rows = list.filter(isAsk);
      if (rows.length > 0) {
        await this.#deps.take(rows);
        this.#deps.setCursor(Math.max(this.#deps.cursor(), ...rows.map((row) => row.seq)));
      }
    } catch (error) {
      this.#failures += 1;
      return failureDelay(this.#failures, error);
    }
    this.#failures = 0;
    return this.#deps.listening?.() === true ? RELEASE_REQUESTS_LISTENING_MS : RELEASE_REQUESTS_POLL_MS;
  }
}

export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

/** Asks the relay for the requests after `after` (the read key). Rejects when it cannot be reached. */
export function fetchReleaseRequestsFromRelay(
  settings: RelaySettings,
  timeoutMs = 5_000,
  doFetch: Fetcher = fetch,
): (after: number) => Promise<unknown> {
  return async (after) => {
    const response = await doFetch(`${settings.url}/release-requests?after=${String(after)}`, {
      headers: { authorization: `Bearer ${settings.readKey}` },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw unavailable(response);
    return (await response.json()) as unknown;
  };
}

/**
 * Tells the relay what became of a request, with the computer's key (the only key that may answer). Only the status
 * word, a short reason and the public release link are sent: never notes, never the owner's edits.
 */
export function answerReleaseRequestOnRelay(
  settings: RelaySettings,
  computerKey: string,
  doFetch: Fetcher = fetch,
  timeoutMs = 5_000,
): (id: string, status: ReleaseRequestStatus, extra: { reason?: string; link?: string }) => Promise<void> {
  return async (id, status, extra) => {
    const response = await doFetch(`${settings.url}/release-requests/${id}`, {
      method: "PUT",
      headers: { authorization: `Bearer ${computerKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        status,
        ...(extra.reason === undefined ? {} : { reason: extra.reason }),
        ...(extra.link === undefined ? {} : { link: extra.link }),
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw unavailable(response);
  };
}
