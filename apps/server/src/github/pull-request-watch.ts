import {
  unreadRepos,
  withHeardRepos,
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
  /**
   * Repositories named by the office's own notes ("owner/repo" of each thread's pull request). They are read too,
   * read-only, next to the saved list, so another project's merged pull requests settle its rows without anyone
   * adding the repository by hand (cleanup-gaps).
   */
  readonly heard?: () => readonly string[];
  /**
   * Every pull request the office's rows point to ("owner/repo#12"). One that is not among the newest ones the list
   * returns is looked up on its own (clear-stale-rows), so an old merged pull request still settles its row.
   */
  readonly named?: () => readonly string[];
}

/** How many pull requests are looked up on their own in one reading; the rest wait for the next one. */
export const LOOKUP_CAP = 10;
/** A pull request that gave no record is tried again after 1, 2, 4 ... passes, never more than this many. */
export const LOOKUP_MAX_BACKOFF_PASSES = 32;

/**
 * Keeps the latest pull request state in memory. It fails closed: no token, no repositories or a refused token mean
 * "not connected", and the office works from its threads alone. It uses no model and writes nothing to GitHub.
 */
export class PullRequestWatch {
  private readonly deps: PullRequestWatchDeps;
  private records: readonly PullRequestRecord[] = [];
  private readonly byRepo = new Map<string, PullRequestRecord[]>();
  private readonly states = new Map<string, RepoReadState>();
  /** Pull requests found by a direct look-up, by "repo#number" in the case the repository is read under. */
  private readonly looked = new Map<string, PullRequestRecord>();
  /** Look-ups that gave no record: how many times in a row, and the first pass they may be tried again. */
  private readonly missed = new Map<string, { readonly times: number; readonly retryAt: number }>();
  private pass = 0;
  private status: PullRequestReading["status"];
  /** Failures in a row, by repository: one repository that cannot be reached must not spoil the others. */
  private readonly repoFailures = new Map<string, number>();
  private wait = WATCH_MIN_MS;
  private told = "";
  private checkedAt: number | undefined;
  private problem: PullRequestReading["problem"];

  constructor(deps: PullRequestWatchDeps) {
    this.deps = deps;
    this.status = "not_connected";
    // Only the saved list here: the notes' repositories are asked for later, once the office has finished starting.
    this.problem = this.startProblem(this.deps.repos);
    this.told = this.fingerprint();
  }

  /** The saved repositories plus the ones notes named, worked out each time because notes keep arriving. */
  private repos(): readonly ReadRepo[] {
    return this.deps.heard === undefined
      ? this.deps.repos
      : withHeardRepos(this.deps.repos, this.deps.heard());
  }

  private startProblem(repos: readonly ReadRepo[]): PullRequestReading["problem"] {
    return repos.length === 0 ? "no-repos" : this.deps.hasToken ? undefined : "no-token";
  }

  reading(): PullRequestReading {
    const current = this.repos();
    // Before the first read, "no repositories" can stop being true when a note names one.
    const problem = this.checkedAt === undefined ? this.startProblem(current) : this.problem;
    const repos: RepoReading[] = current.map((r) => ({
      repo: r.repo,
      source: r.source,
      state: this.states.get(r.repo) ?? "not-yet",
    }));
    const found =
      this.deps.found === undefined
        ? undefined
        : unreadRepos(
            this.deps.found(),
            current.map((r) => r.repo),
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
      ...(problem !== undefined ? { problem } : {}),
      ...(found !== undefined ? { found } : {}),
    };
  }

  /** Reads once and returns how long to wait before the next read. */
  async poll(): Promise<number> {
    const current = this.repos();
    if (current.length === 0 || !this.deps.hasToken) return WATCH_MAX_MS;
    let failed = false;
    let refused = 0;
    const failedNow = new Set<string>();
    // One pass over every repository, so the cap on detail reads is shared between them.
    this.deps.source.beginPass?.();
    try {
      for (const { repo } of current) {
        try {
          this.byRepo.set(repo, [...(await this.deps.source.list(repo))]);
          this.states.set(repo, "read");
          this.repoFailures.delete(repo);
        } catch (error) {
          if (error instanceof GithubRefusedError) {
            // The token cannot see this one: drop what it said and carry on with the others.
            this.byRepo.delete(repo);
            this.states.set(repo, "refused");
            refused += 1;
            this.repoFailures.delete(repo);
          } else {
            failed = true;
            failedNow.add(repo);
            const times = (this.repoFailures.get(repo) ?? 0) + 1;
            this.repoFailures.set(repo, times);
            // Three in a row: this repository is marked on its own and no longer speaks for its pull requests.
            if (times >= FAILURES_BEFORE_OLD) this.states.set(repo, "unreachable");
          }
        }
      }
      await this.lookUp(current);
    } finally {
      this.deps.source.endPass?.();
    }
    // Every repository that is not refused keeps failing: nothing is left to trust, so the whole reading goes old.
    const live = current.filter((r) => this.states.get(r.repo) !== "refused");
    const allDown = live.length > 0 && live.every((r) => this.states.get(r.repo) === "unreachable");
    // An unreachable repository's last answer is kept only when the whole reading is old (and shows no status anyway).
    const all = current.flatMap((r) =>
      this.states.get(r.repo) === "unreachable" && !allDown
        ? []
        : [...(this.byRepo.get(r.repo) ?? []), ...this.foundIn(r.repo)],
    );
    const changed = JSON.stringify(all) !== JSON.stringify(this.records);
    this.records = all;
    this.checkedAt = Date.now();
    this.problem = refused === current.length ? "refused" : failed ? "unreachable" : undefined;
    if (refused === current.length) {
      this.status = "not_connected";
      this.tell();
      return WATCH_MAX_MS;
    }
    if (allDown) {
      this.status = "old";
      this.tell();
      const worst = Math.max(...live.map((r) => this.repoFailures.get(r.repo) ?? 0));
      return Math.min(WATCH_MIN_MS * 2 ** Math.min(worst, 4), WATCH_MAX_MS);
    }
    // Nothing has answered yet (a first read that failed): there is no reading to call connected.
    if (!live.some((r) => this.states.get(r.repo) === "read")) {
      this.tell();
      const worst = Math.max(...[...failedNow].map((repo) => this.repoFailures.get(repo) ?? 0));
      return Math.min(WATCH_MIN_MS * 2 ** Math.min(worst, 4), WATCH_MAX_MS);
    }
    // At least one repository answered: the reading stays connected, and a failing one is marked on its own.
    this.status = "connected";
    // The reading works: a failing repository is named in the repository list, not as a problem with the whole.
    this.problem = undefined;
    // A repository that failed this pass backs the next read off a little, but the others keep their pace.
    this.wait = changed ? WATCH_MIN_MS : Math.min(this.wait * 2, WATCH_MAX_MS);
    if (failed) {
      this.tell();
      const worst = Math.max(...[...failedNow].map((repo) => this.repoFailures.get(repo) ?? 0));
      return Math.min(this.wait, Math.min(WATCH_MIN_MS * 2 ** Math.min(worst, 4), WATCH_MAX_MS));
    }
    // The first good read is news even when it finds nothing: the office goes from not connected to connected.
    this.tell();
    return this.wait;
  }

  private foundIn(repo: string): PullRequestRecord[] {
    return [...this.looked.values()].filter((r) => r.repo === repo);
  }

  /**
   * Looks up, one by one and read-only, the pull requests rows name that the list did not hold. Fails closed: a
   * look-up that fails or finds nothing leaves no fact, so the row stays as it is. A merged or closed one never
   * changes and is kept while a row names it; an open one is read again each pass.
   */
  private async lookUp(current: readonly ReadRepo[]): Promise<void> {
    const source = this.deps.source;
    if (this.deps.named === undefined || source.get === undefined) return;
    this.pass += 1;
    const readable = new Map(
      current.filter((r) => this.states.get(r.repo) === "read").map((r) => [r.repo.toLowerCase(), r.repo]),
    );
    const wanted = new Map<string, { repo: string; number: number }>();
    for (const ref of this.deps.named()) {
      const [name, num] = ref.split("#");
      const repo = readable.get((name ?? "").toLowerCase());
      const number = Number(num);
      if (repo === undefined || !Number.isSafeInteger(number) || number < 1) continue;
      const listed = this.byRepo.get(repo) ?? [];
      if (listed.some((r) => r.number === number)) continue;
      wanted.set(`${repo}#${String(number)}`, { repo, number });
    }
    // What no row names any more is forgotten.
    for (const key of [...this.looked.keys()]) if (!wanted.has(key)) this.looked.delete(key);
    // An open one keeps no old reading into a new pass: it is read again below, or it says it was not read.
    for (const [key, kept] of this.looked) {
      if (kept.state !== "open") continue;
      const { health: _old, unread: _why, ...bare } = kept;
      this.looked.set(key, { ...bare, unread: "not-yet" });
    }
    for (const key of [...this.missed.keys()]) if (!wanted.has(key)) this.missed.delete(key);
    // Never-looked-up first, oldest (lowest number) first; missed and still-open ones after them. Merged and closed are final.
    const rank = (key: string) => (this.looked.has(key) || this.missed.has(key) ? 1 : 0);
    const todo = [...wanted.entries()]
      .filter(([key]) => {
        const state = this.looked.get(key)?.state;
        // One that gave no record waits out its back-off, so it cannot use up the cap for good.
        return state !== "merged" && state !== "closed" && (this.missed.get(key)?.retryAt ?? 0) <= this.pass;
      })
      .sort(([ka, a], [kb, b]) => rank(ka) - rank(kb) || a.number - b.number)
      .slice(0, LOOKUP_CAP);
    for (const [key, { repo, number }] of todo) {
      let record: PullRequestRecord | undefined;
      try {
        record = await source.get(repo, number);
      } catch {
        // One failed look-up must not fail the reading: that pull request just has no fact this time.
      }
      if (record !== undefined) {
        this.looked.set(key, record);
        this.missed.delete(key);
      } else {
        // The look-up gave nothing this time: a known open pull request says the read failed, never its old status.
        const known = this.looked.get(key);
        if (known !== undefined && known.state === "open")
          this.looked.set(key, { ...known, unread: "read-failed" });
        const times = (this.missed.get(key)?.times ?? 0) + 1;
        const wait = Math.min(2 ** (times - 1), LOOKUP_MAX_BACKOFF_PASSES);
        this.missed.set(key, { times, retryAt: this.pass + wait });
      }
    }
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
