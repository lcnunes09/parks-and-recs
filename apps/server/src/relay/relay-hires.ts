import { parseHireRecord, type HireRecord } from "@parks-and-recs/core";
import { failureDelay, unavailable } from "./backoff.ts";
import type { RelaySettings } from "./relay-collector.ts";

/** Ask about the hired list this often while no line to the relay is open (a hire shows within about a minute). */
export const HIRES_POLL_MS = 60_000;
/** With the line open, news arrives on it, so asking is only a safety net. */
export const HIRES_LISTENING_MS = 5 * 60_000;

/** How many hires the relay sends in one answer; a full page means there may be more to ask for. */
export const HIRES_PAGE_SIZE = 500;
/** A safety stop on one round of asking (about 50,000 hires). */
const MAX_PAGES = 100;

export interface HiresPage {
  readonly hires: readonly { readonly seq: number; readonly record: unknown }[];
}

const isPage = (value: unknown): value is HiresPage =>
  typeof value === "object" &&
  value !== null &&
  "hires" in value &&
  Array.isArray(value.hires) &&
  value.hires.every(
    (entry: unknown) =>
      typeof entry === "object" && entry !== null && "seq" in entry && Number.isSafeInteger(entry.seq),
  );

export interface HireSyncDeps {
  readonly fetchHires: (after: number) => Promise<unknown>;
  /** Hands over every record that passed the checks. */
  readonly take: (records: readonly HireRecord[]) => void;
  readonly cursor: () => number;
  readonly setCursor: (seq: number) => void;
  readonly listening?: () => boolean;
}

/**
 * Keeps this office's hired list the same as the relay's, so a hire made on one computer appears on the others.
 * It reads only what changed after its own number, at start-up and when the line says the list changed, and
 * rarely otherwise (the relay's free daily read allowance, kept in mind). The relay is not trusted: every record
 * goes through the same checks as an introduction, and one that fails is skipped.
 */
export class HireSync {
  private readonly deps: HireSyncDeps;
  private failures = 0;

  constructor(deps: HireSyncDeps) {
    this.deps = deps;
  }

  /** One round of asking (as many pages as the relay has), and how long to wait before the next, in milliseconds. */
  async pollOnce(): Promise<number> {
    for (let pages = 0; pages < MAX_PAGES; pages += 1) {
      let page: unknown;
      try {
        page = await this.deps.fetchHires(this.deps.cursor());
      } catch (error) {
        this.failures += 1;
        return failureDelay(this.failures, error);
      }
      if (!isPage(page)) {
        this.failures += 1;
        return failureDelay(this.failures);
      }
      this.failures = 0;
      const records = page.hires.flatMap(({ record }) => {
        const parsed = parseHireRecord(record);
        return parsed.ok ? [parsed.record] : [];
      });
      const newest = Math.max(this.deps.cursor(), ...page.hires.map((entry) => entry.seq));
      if (page.hires.length > 0) {
        this.deps.take(records);
        this.deps.setCursor(newest);
      }
      if (page.hires.length < HIRES_PAGE_SIZE) break;
    }
    return this.deps.listening?.() === true ? HIRES_LISTENING_MS : HIRES_POLL_MS;
  }
}

/** Asks the relay for the hired list after `after` (the read key). Rejects when it cannot be reached. */
export function fetchHiresFromRelay(
  settings: RelaySettings,
  timeoutMs = 5_000,
): (after: number) => Promise<unknown> {
  return async (after) => {
    const response = await fetch(`${settings.url}/hires?after=${String(after)}`, {
      headers: { authorization: `Bearer ${settings.readKey}` },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw unavailable(response);
    return (await response.json()) as unknown;
  };
}

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

/**
 * Sends the owner's answer to the relay, with the computer's key (the only key that may approve). A record the relay
 * has never heard of (a stranger the owner hired) is introduced first. Failures reject, and the caller says so:
 * the answer is already kept in this office, and the relay is told again the next time the owner answers.
 */
export function sendHireToRelay(
  settings: RelaySettings,
  computerKey: string,
  doFetch: Fetcher = fetch,
  timeoutMs = 5_000,
): (record: HireRecord, introduced: boolean) => Promise<void> {
  const send = async (method: string, path: string, body: unknown) => {
    const response = await doFetch(`${settings.url}${path}`, {
      method,
      headers: { authorization: `Bearer ${computerKey}`, "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw unavailable(response);
  };
  return async (record, introduced) => {
    if (introduced) await send("POST", "/hires", record.introduction);
    await send("PUT", `/hires/${record.agentId}`, record);
  };
}
