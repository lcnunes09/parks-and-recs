import type { PullRequestReading, PullRequestRecord, PullRequestSource } from "@parks-and-recs/core";
import { GithubRefusedError } from "./github-pull-requests.ts";

/** About a minute at first, doubling up to ten minutes while nothing changes (read-pr-state-for-phases). */
export const WATCH_MIN_MS = 60_000;
export const WATCH_MAX_MS = 10 * 60_000;
/** After this many failures in a row the last answer is marked old, and no new wording comes from it. */
export const FAILURES_BEFORE_OLD = 3;

export interface PullRequestWatchDeps {
  readonly source: PullRequestSource;
  /** The repositories the owner listed. Nothing else is ever read. */
  readonly repos: readonly string[];
  /** Whether a read token is set. The token itself never comes in here, so it cannot be logged or sent on. */
  readonly hasToken: boolean;
  /** Called when what windows should show changed. */
  readonly changed: () => void;
}

/**
 * Keeps the latest pull request state in memory. It fails closed: no token, no repositories or a refused token mean
 * "not connected", and the office works from its threads alone. It uses no model and writes nothing to GitHub.
 */
export class PullRequestWatch {
  private readonly deps: PullRequestWatchDeps;
  private records: readonly PullRequestRecord[] = [];
  private status: PullRequestReading["status"];
  private failures = 0;
  private wait = WATCH_MIN_MS;
  private told = "";

  constructor(deps: PullRequestWatchDeps) {
    this.deps = deps;
    this.status = "not_connected";
    this.told = this.fingerprint();
  }

  reading(): PullRequestReading {
    return { status: this.status, records: this.records };
  }

  /** Reads once and returns how long to wait before the next read. */
  async poll(): Promise<number> {
    if (this.deps.repos.length === 0 || !this.deps.hasToken) return WATCH_MAX_MS;
    try {
      const all: PullRequestRecord[] = [];
      for (const repo of this.deps.repos) all.push(...(await this.deps.source.list(repo)));
      const changed = JSON.stringify(all) !== JSON.stringify(this.records);
      this.records = all;
      this.failures = 0;
      this.status = "connected";
      this.wait = changed ? WATCH_MIN_MS : Math.min(this.wait * 2, WATCH_MAX_MS);
      // The first good read is news even when it finds nothing: the office goes from not connected to connected.
      this.tell();
      return this.wait;
    } catch (error) {
      if (error instanceof GithubRefusedError) {
        this.records = [];
        this.status = "not_connected";
        this.tell();
        return WATCH_MAX_MS;
      }
      this.failures += 1;
      if (this.failures >= FAILURES_BEFORE_OLD) this.status = "old";
      this.tell();
      return Math.min(WATCH_MIN_MS * 2 ** Math.min(this.failures, 4), WATCH_MAX_MS);
    }
  }

  private fingerprint(): string {
    return JSON.stringify([this.status, this.records]);
  }

  private tell(): void {
    const now = this.fingerprint();
    if (now === this.told) return;
    this.told = now;
    this.deps.changed();
  }
}
