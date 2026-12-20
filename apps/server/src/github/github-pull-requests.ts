import type { PullRequestRecord, PullRequestSource } from "@parks-and-recs/core";

/**
 * Reads pull request state from GitHub, read-only (read-pr-state-for-phases). One `GET` per listed repository, and
 * only five things are kept from each pull request: repository, number, branch, state and when it ended. Titles,
 * text, authors, comments and code are never copied, so nothing a pull request says can reach the office.
 */

const API = "https://api.github.com";
const REPO = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;
const TIMEOUT_MS = 10_000;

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

export function githubPullRequestSource(settings: GithubSettings): PullRequestSource {
  const doFetch = settings.fetch ?? fetch;
  return {
    async list(repo) {
      // Only a plain owner/name is ever put in the address, so a odd setting cannot reach another path.
      if (!REPO.test(repo)) throw new Error("not a repository name");
      const response = await doFetch(
        `${API}/repos/${repo}/pulls?state=all&sort=updated&direction=desc&per_page=100`,
        {
          method: "GET",
          headers: {
            authorization: `Bearer ${settings.token}`,
            accept: "application/vnd.github+json",
            "x-github-api-version": "2022-11-28",
            "user-agent": "parks-and-recs-office",
          },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        },
      );
      if (response.status === 401 || response.status === 403 || response.status === 404) {
        throw new GithubRefusedError(response.status);
      }
      if (!response.ok) throw new Error(`GitHub answered ${String(response.status)}`);
      const body: unknown = await response.json();
      if (!Array.isArray(body)) return [];
      return body.flatMap((entry) => {
        const record = recordOf(repo, entry);
        return record === undefined ? [] : [record];
      });
    },
  };
}
