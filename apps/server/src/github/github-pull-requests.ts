import type { PullRequestHealth, PullRequestRecord, PullRequestSource } from "@parks-and-recs/core";

/**
 * Reads pull request state from GitHub, read-only (read-pr-state-for-phases). One `GET` per listed repository, and
 * only five things are kept from each pull request: repository, number, branch, state and when it ended. Titles,
 * text, authors, comments and code are never copied, so nothing a pull request says can reach the office.
 */

const API = "https://api.github.com";
const REPO = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;
const TIMEOUT_MS = 10_000;
const SHA = /^[0-9a-f]{40}$/;

/** Health reads (show-pull-request-health): how many open pull requests per reading, and how often each is re-read. */
export const HEALTH_CAP = 20;
export const HEALTH_EVERY_MS = 2 * 60_000;
export const HEALTH_SLOW_EVERY_MS = 10 * 60_000;
/** Below this many requests left in the hour, health is read slowly. */
export const HEALTH_LOW_ALLOWANCE = 500;

/** GitHub said no to the token (or cannot see the repository): the office treats GitHub as not connected. */
export class GithubRefusedError extends Error {
  constructor(status: number) {
    super(`GitHub refused the read token (${String(status)})`);
    this.name = "GithubRefusedError";
  }
}

export interface GithubSettings {
  readonly token: string;
  /** Injected so tests need no network. */
  readonly fetch?: typeof fetch;
  /** Injected so tests need no waiting; milliseconds since the epoch. */
  readonly now?: () => number;
}

/** A GitHub time as milliseconds, or undefined when it is missing or not a time. */
function timeOf(value: unknown): number | undefined {
  if (typeof value !== "string") return undefined;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? undefined : ms;
}

function recordOf(repo: string, entry: unknown): PullRequestRecord | undefined {
  if (typeof entry !== "object" || entry === null) return undefined;
  const raw = entry as { number?: unknown; state?: unknown; draft?: unknown; head?: unknown };
  const head = raw.head as { ref?: unknown } | null | undefined;
  if (typeof raw.number !== "number" || !Number.isInteger(raw.number)) return undefined;
  if (typeof head?.ref !== "string" || (raw.state !== "open" && raw.state !== "closed")) return undefined;
  const mergedAt = timeOf((entry as { merged_at?: unknown }).merged_at);
  const closedAt = timeOf((entry as { closed_at?: unknown }).closed_at);
  const base = { repo, number: raw.number, branch: head.ref };
  if (mergedAt !== undefined) return { ...base, state: "merged", at: mergedAt };
  if (raw.state === "closed")
    return { ...base, state: "closed", ...(closedAt !== undefined ? { at: closedAt } : {}) };
  return { ...base, state: raw.draft === true ? "draft" : "open" };
}

/** What the list says about an open pull request, kept only to decide whether to look again. */
interface Marker {
  readonly sha: string;
  readonly updated: string;
}

interface Cached {
  readonly marker: Marker;
  readonly readAt: number;
  readonly health: PullRequestHealth;
}

function markerOf(entry: unknown): Marker {
  const raw = entry as { updated_at?: unknown; head?: { sha?: unknown } | null };
  return {
    sha: typeof raw.head?.sha === "string" ? raw.head.sha : "",
    updated: typeof raw.updated_at === "string" ? raw.updated_at : "",
  };
}

/** Whether a finished run or status makes the checks fail, and whether one is still going. */
const FAILED_RUN = new Set(["failure", "timed_out", "cancelled", "action_required"]);
const FAILED_STATUS = new Set(["failure", "error"]);

function checksOf(runs: unknown, statuses: unknown): PullRequestHealth["checks"] {
  const runList = (runs as { check_runs?: unknown }).check_runs;
  const statusList = (statuses as { statuses?: unknown }).statuses;
  let failing = false;
  let running = false;
  for (const run of Array.isArray(runList) ? (runList as unknown[]) : []) {
    const r = run as { status?: unknown; conclusion?: unknown } | null;
    if (r?.status !== "completed") running = true;
    else if (typeof r.conclusion === "string" && FAILED_RUN.has(r.conclusion)) failing = true;
  }
  for (const status of Array.isArray(statusList) ? (statusList as unknown[]) : []) {
    const state = (status as { state?: unknown } | null)?.state;
    if (typeof state === "string" && FAILED_STATUS.has(state)) failing = true;
    else if (state === "pending") running = true;
  }
  if (failing) return "failing";
  if (running) return "running";
  // Nothing to wait for (no checks at all) reads as passing, so a project without CI can still be "ready".
  return "passing";
}

/** The record with its health, and the reason it still has no status when the checks cannot be read. */
function withReading(record: PullRequestRecord, health: PullRequestHealth): PullRequestRecord {
  const unread =
    health.checks === "unreadable" && health.merge !== "conflicts" ? "checks-refused" : undefined;
  return { ...record, health, ...(unread !== undefined ? { unread } : {}) };
}

export function githubPullRequestSource(settings: GithubSettings): PullRequestSource {
  const doFetch = settings.fetch ?? fetch;
  const now = settings.now ?? (() => Date.now());
  const cache = new Map<string, Cached>();
  // What GitHub last said about the hourly allowance; health reads slow down, then stop, as it runs out.
  let remaining = Number.POSITIVE_INFINITY;
  let resetsAt = 0;
  // Health reads made in the current pass. A pass (see beginPass) spans every repository, so the cap is one shared
  // budget, not a cap per repository. Within a repository the newest open pull request is read first; across
  // repositories the budget goes in the order they are read (show-one-line-per-pull-request).
  let passReads = 0;
  let inPass = false;

  const get = async (path: string): Promise<Response> => {
    const response = await doFetch(`${API}${path}`, {
      method: "GET",
      headers: {
        authorization: `Bearer ${settings.token}`,
        accept: "application/vnd.github+json",
        "x-github-api-version": "2022-11-28",
        "user-agent": "parks-and-recs-office",
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const left = Number(response.headers.get("x-ratelimit-remaining"));
    const reset = Number(response.headers.get("x-ratelimit-reset"));
    if (response.headers.get("x-ratelimit-remaining") !== null && Number.isFinite(left)) remaining = left;
    if (response.headers.get("x-ratelimit-reset") !== null && Number.isFinite(reset)) resetsAt = reset * 1000;
    return response;
  };

  /** Looks at one open pull request: merge first, then checks. Returns nothing when it cannot say. */
  async function healthOf(
    repo: string,
    number: number,
    /** The pull request's own detail, when the caller just read it, so it is not fetched twice. */
    detail?: unknown,
  ): Promise<PullRequestHealth | undefined> {
    let raw = detail;
    if (raw === undefined) {
      const pull = await get(`/repos/${repo}/pulls/${String(number)}`);
      if (!pull.ok) return undefined;
      raw = await pull.json();
    }
    const body = raw as {
      mergeable?: unknown;
      mergeable_state?: unknown;
      head?: { sha?: unknown } | null;
    };
    const sha = body.head?.sha;
    if (typeof sha !== "string" || !SHA.test(sha)) return undefined;
    const merge: PullRequestHealth["merge"] =
      body.mergeable_state === "dirty" ? "conflicts" : body.mergeable === true ? "clean" : "unknown";
    const [runs, statuses] = [
      await get(`/repos/${repo}/commits/${sha}/check-runs?per_page=100`),
      await get(`/repos/${repo}/commits/${sha}/status?per_page=100`),
    ];
    // A refusal on checks only (the pull request itself read fine) means this token cannot see checks.
    const refused = (r: Response) => r.status === 401 || r.status === 403 || r.status === 404;
    // `readAt` is when this look happened; a reused reading keeps it, so a chip can say how old it is.
    const readAt = now();
    if (refused(runs) || refused(statuses)) return { merge, checks: "unreadable", readAt };
    if (!runs.ok || !statuses.ok) return undefined;
    return { merge, checks: checksOf(await runs.json(), await statuses.json()), readAt };
  }

  /**
   * Gives one open pull request its health, or says why it has none (say-when-pr-checks-unread): checks the token
   * cannot read, a failed read, or "not yet" when the shared per-pass cap or the hourly allowance is spent. A
   * changed pull request is looked at again at once; an unchanged one is reused for a couple of minutes.
   */
  async function readWithHealth(
    record: PullRequestRecord,
    marker: Marker,
    detail?: unknown,
  ): Promise<PullRequestRecord> {
    const key = `${record.repo}#${String(record.number)}`;
    const kept = cache.get(key);
    const every = remaining < HEALTH_LOW_ALLOWANCE ? HEALTH_SLOW_EVERY_MS : HEALTH_EVERY_MS;
    const same =
      kept !== undefined && kept.marker.sha === marker.sha && kept.marker.updated === marker.updated;
    // Fresh enough, or unchanged since the last look: reuse it. A changed pull request is looked at again at once.
    if (kept !== undefined && same && now() - kept.readAt < every) return withReading(record, kept.health);
    const spent = remaining <= 0 && now() < resetsAt;
    if (passReads >= HEALTH_CAP || spent) {
      // Not read in this pass: no status, never an old one (show-one-line-per-pull-request).
      return { ...record, unread: "not-yet" };
    }
    passReads += 1;
    let health: PullRequestHealth | undefined;
    try {
      health = await healthOf(record.repo, record.number, detail);
    } catch {
      // A failed detail read must not fail the reading: this one pull request simply shows no status.
      health = undefined;
    }
    if (health === undefined) {
      cache.delete(key);
      return { ...record, unread: "read-failed" };
    }
    // While GitHub has not worked the merge out, ask again at the next reading instead of waiting two minutes.
    if (health.merge === "unknown") cache.delete(key);
    else cache.set(key, { marker, readAt: now(), health });
    return withReading(record, health);
  }

  return {
    beginPass() {
      inPass = true;
      passReads = 0;
    },
    endPass() {
      inPass = false;
    },
    async get(repo, number) {
      if (!REPO.test(repo)) throw new Error("not a repository name");
      if (!Number.isSafeInteger(number) || number < 1) throw new Error("not a pull request number");
      // Like the health reads, stop asking once GitHub says the hourly allowance is spent, until it resets.
      if (remaining <= 0 && now() < resetsAt) return undefined;
      const response = await get(`/repos/${repo}/pulls/${String(number)}`);
      // Unlike the list, a refusal here is about this one pull request: no record, and GitHub is not "not connected".
      if (!response.ok) return undefined;
      const body: unknown = await response.json();
      const record = recordOf(repo, body);
      if (record?.number !== number) return undefined;
      // An open pull request is read for health too, from the same per-pass budget as the list.
      if (record.state !== "open") return record;
      if (!inPass) passReads = 0;
      return readWithHealth(record, markerOf(body), body);
    },
    async list(repo) {
      // Without a pass around it, one repository is its own pass.
      if (!inPass) passReads = 0;
      // Only a plain owner/name is ever put in the address, so a odd setting cannot reach another path.
      if (!REPO.test(repo)) throw new Error("not a repository name");
      const response = await get(`/repos/${repo}/pulls?state=all&sort=updated&direction=desc&per_page=100`);
      if (response.status === 401 || response.status === 403 || response.status === 404) {
        throw new GithubRefusedError(response.status);
      }
      if (!response.ok) throw new Error(`GitHub answered ${String(response.status)}`);
      const body: unknown = await response.json();
      if (!Array.isArray(body)) return [];
      const markers = new Map<number, Marker>();
      const records = body.flatMap((entry) => {
        const record = recordOf(repo, entry);
        if (record === undefined) return [];
        if (record.state === "open") markers.set(record.number, markerOf(entry));
        return [record];
      });
      const seen = new Set<string>();
      const done = new Map<number, PullRequestRecord>();
      // Open pull requests are looked at newest first, so the ones a thread has just opened are never the ones left out.
      const newestOpenFirst = records
        .filter((r) => r.state === "open" && markers.has(r.number))
        .sort((a, b) => b.number - a.number);
      for (const record of newestOpenFirst) {
        const marker = markers.get(record.number);
        if (marker === undefined) continue;
        const key = `${repo}#${String(record.number)}`;
        seen.add(key);
        done.set(record.number, await readWithHealth(record, marker));
      }
      // Everything is handed on in the order GitHub listed it, whatever order the reading was done in.
      const out = records.map((r) => done.get(r.number) ?? r);
      for (const key of [...cache.keys()])
        if (key.startsWith(`${repo}#`) && !seen.has(key)) cache.delete(key);
      return out;
    },
  };
}
