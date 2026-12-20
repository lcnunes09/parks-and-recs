import {
  unreadRepos,
  type PullRequestReading,
  type PullRequestRecord,
  type PullRequestSource,
  type ReadRepo,
  type RepoReading,
  type RepoReadState,
} from "@parks-and-recs/core";
import { GithubRefusedError } from "./github-pull-requests.ts";

/** About a minute at first, doubling up to ten minutes while nothing changes (read-pr-state-for-phases). */
export const WATCH_MIN_MS = 60_000;
export const WATCH_MAX_MS = 10 * 60_000;
/** After this many failures in a row the last answer is marked old, and no new wording comes from it. */
export const FAILURES_BEFORE_OLD = 3;

export interface PullRequestWatchDeps {
  readonly source: PullRequestSource;
  /** The repositories to read (this clone's own, the ones added here, the roster's). Nothing else is ever read. */
  readonly repos: readonly ReadRepo[];
  /** Whether a read token is set. The token itself never comes in here, so it cannot be logged or sent on. */
  readonly hasToken: boolean;
  /** Called when what windows should show changed. */
  readonly changed: () => void;
  /** Names of repositories found on this computer (names only). Those not already read are passed on to windows. */
  readonly found?: () => readonly string[];
}

/**
 * Keeps the latest pull request state in memory. It fails closed: no token, no repositories or a refused token mean
 * "not connected", and the office works from its threads alone. It uses no model and writes nothing to GitHub.
 */
export class PullRequestWatch {
  private readonly deps: PullRequestWatchDeps;
  private records: readonly PullRequestRecord[] = [];
  private readonly byRepo = new Map<string, PullRequestRecord[]>();
  private readonly states = new Map<string, RepoReadState>();
  private status: PullRequestReading["status"];
  private failures = 0;
  private wait = WATCH_MIN_MS;
  private told = "";
  private checkedAt: number | undefined;
  private problem: PullRequestReading["problem"];

  constructor(deps: PullRequestWatchDeps) {
    this.deps = deps;
    this.status = "not_connected";
    this.problem = this.deps.repos.length === 0 ? "no-repos" : this.deps.hasToken ? undefined : "no-token";
    this.told = this.fingerprint();
  }

  reading(): PullRequestReading {
    const repos: RepoReading[] = this.deps.repos.map((r) => ({
      repo: r.repo,
      source: r.source,
      state: this.states.get(r.repo) ?? "not-yet",
    }));
    const found =
      this.deps.found === undefined
        ? undefined
        : unreadRepos(
            this.deps.found(),
            this.deps.repos.map((r) => r.repo),
          );
    const unreadable = [
      ...new Set(this.records.filter((r) => r.health?.checks === "unreadable").map((r) => r.repo)),
    ];
    return {
      status: this.status,
      records: this.records,
      ...(unreadable.length > 0 ? { checksUnreadable: unreadable } : {}),
      repos,
      hasToken: this.deps.hasToken,
      ...(this.checkedAt !== undefined ? { checkedAt: this.checkedAt } : {}),
      ...(this.problem !== undefined ? { problem: this.problem } : {}),
      ...(found !== undefined ? { found } : {}),
    };
  }

  /** Reads once and returns how long to wait before the next read. */
  async poll(): Promise<number> {
    if (this.deps.repos.length === 0 || !this.deps.hasToken) return WATCH_MAX_MS;
    let failed = false;
    let refused = 0;
    for (const { repo } of this.deps.repos) {
      try {
        this.byRepo.set(repo, [...(await this.deps.source.list(repo))]);
        this.states.set(repo, "read");
      } catch (error) {
        if (error instanceof GithubRefusedError) {
          // The token cannot see this one: drop what it said and carry on with the others.
          this.byRepo.delete(repo);
          this.states.set(repo, "refused");
          refused += 1;
        } else {
          failed = true;
        }
      }
    }
    const all = this.deps.repos.flatMap((r) => this.byRepo.get(r.repo) ?? []);
    const changed = JSON.stringify(all) !== JSON.stringify(this.records);
    this.records = all;
    this.checkedAt = Date.now();
    this.problem = refused === this.deps.repos.length ? "refused" : failed ? "unreachable" : undefined;
    if (refused === this.deps.repos.length) {
      this.status = "not_connected";
      this.tell();
      return WATCH_MAX_MS;
    }
    if (failed) {
      this.failures += 1;
      if (this.failures >= FAILURES_BEFORE_OLD) this.status = "old";
      this.tell();
      return Math.min(WATCH_MIN_MS * 2 ** Math.min(this.failures, 4), WATCH_MAX_MS);
    }
    this.failures = 0;
    this.status = "connected";
    this.wait = changed ? WATCH_MIN_MS : Math.min(this.wait * 2, WATCH_MAX_MS);
    // The first good read is news even when it finds nothing: the office goes from not connected to connected.
    this.tell();
    return this.wait;
  }

  private fingerprint(): string {
    return JSON.stringify([this.status, this.records, [...this.states], this.problem]);
  }

  private tell(): void {
    const now = this.fingerprint();
    if (now === this.told) return;
    this.told = now;
    this.deps.changed();
  }
}
