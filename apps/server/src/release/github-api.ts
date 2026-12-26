import { createSign } from "node:crypto";
import {
  GitHubRefusal,
  REPO_NAME,
  ReleaseReadError,
  RosaSetupError,
  type GitHubPort,
  type PublishCall,
  type PullSummary,
  type ReleaseFacts,
} from "./github-port.ts";
import { VERSION_STYLE } from "./checks.ts";
import type { ProjectReads } from "./connection-pieces.ts";
import type { InstallRead } from "./install-watch.ts";
import { releaseTitle } from "./release-title.ts";
import { lagTolerantTimeout } from "./lag-tolerant-timeout.ts";
import { explainNetworkError } from "./network-reason.ts";

const API = "https://api.github.com";

/**
 * The only GitHub calls the office can make for Rosa. Anything not matching one of these is refused before it
 * leaves the computer: no merge, no push, no branch or tag changes, no editing or deleting a release.
 */
const SEG = "[A-Za-z0-9._-]+";
const R = `/repos/${SEG}/${SEG}`;
const ALLOWED: readonly { method: string; path: RegExp }[] = [
  // The App's own page address, for the connect card's button.
  { method: "GET", path: /^\/app$/ },
  {
    method: "GET",
    path: new RegExp(
      `^${R}(/installation|/commits/[A-Za-z0-9._-]+|/rules/branches/${SEG}|/rulesets|/rulesets/\\d+|/tags|/releases/latest|/releases/tags/v\\d+\\.\\d+\\.\\d+|/pulls|/compare/[A-Za-z0-9._-]+\\.\\.\\.[a-f0-9]{40}|/contents/\\.github/workflows(/[A-Za-z0-9._-]+)?|/commits/[a-f0-9]{40}/(check-runs|status))?$`,
    ),
  },
  { method: "POST", path: /^\/app\/installations\/\d+\/access_tokens$/ },
  { method: "POST", path: new RegExp(`^${R}/releases$`) },
];

/** What a read is for, in plain words, so a failure names it without showing an address, a commit or a token. */
const READ_LABELS: readonly [RegExp, string][] = [
  [/^\/app$/, "the App's page"],
  [/\/installation$/, "the App's install"],
  [/\/access_tokens$/, "the sign-in token"],
  [/\/commits\/[a-f0-9]{40}\/check-runs$/, "the main line's check runs"],
  [/\/commits\/[a-f0-9]{40}\/status$/, "the main line's statuses"],
  [/\/compare\//, "the commits since the last release"],
  [/\/rules\/branches\//, "the main-line rules"],
  [/\/rulesets/, "the rulesets"],
  [/\/tags$/, "the tag list"],
  [/\/pulls$/, "the pull requests"],
  [/\/contents\//, "the workflow files"],
  [/\/releases\//, "the latest release"],
  [/\/commits\//, "a commit"],
  [/^\/repos\/[^/]+\/[^/]+$/, "the project"],
];

export const readLabel = (path: string): string =>
  READ_LABELS.find(([pattern]) => pattern.test(path))?.[1] ?? "GitHub";

export function callAllowed(method: string, path: string): boolean {
  return ALLOWED.some((rule) => rule.method === method && rule.path.test(path));
}

export interface GitHubApiDeps {
  readonly appId: string;
  /** The App's private key. Lives only on the owner's computer. */
  readonly privateKeyPem: string;
  readonly fetch: typeof fetch;
  readonly now: () => number;
  /** Waits between tries. Tests pass one that returns at once. */
  readonly sleep?: (ms: number) => Promise<void>;
  /** The longest one try may take. Default 10 seconds. */
  readonly timeoutMs?: number;
}

interface Answer {
  readonly status: number;
  readonly body: unknown;
}

/** Tries per read, and the pause before each new try. Reads are safe to repeat; creating a release never is. */
const TRIES = 4;
const PAUSES_MS = [300, 900, 2000];
const BUSY = new Set([502, 503, 504]);
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const b64url = (data: Buffer | string): string => Buffer.from(data).toString("base64url");

/** A real GitHub, reached only through the allow-list, signed in as Rosa's own App. */
export class GitHubApi implements GitHubPort {
  readonly #deps: GitHubApiDeps;
  readonly #tokens = new Map<string, { token: string; until: number }>();

  constructor(deps: GitHubApiDeps) {
    this.#deps = deps;
  }

  #appJwt(): string {
    const nowSeconds = Math.floor(this.#deps.now() / 1000);
    const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    const claims = b64url(
      JSON.stringify({ iat: nowSeconds - 30, exp: nowSeconds + 9 * 60, iss: this.#deps.appId }),
    );
    try {
      const signature = createSign("RSA-SHA256").update(`${head}.${claims}`).sign(this.#deps.privateKeyPem);
      return `${head}.${claims}.${b64url(signature)}`;
    } catch {
      // The crypto error can quote the key's own text, so it is never passed on.
      throw new RosaSetupError(
        "Rosa's App key file could not be used to sign in (is it the full .pem file?)",
      );
    }
  }

  /**
   * One GitHub call. `repeatable` calls (reads, and minting a token) get a time limit per try and a few
   * second tries when the network drops or GitHub is busy. A real answer (401, 403, 404, 422) is never retried, and
   * neither is creating a release.
   */
  async #call(
    method: string,
    path: string,
    token: string,
    body?: unknown,
    repeatable = method === "GET",
  ): Promise<Answer> {
    const bare = path.split("?")[0] ?? path;
    if (!callAllowed(method, bare))
      throw new Error(`The office does not make this GitHub call: ${method} ${bare}`);
    const tries = repeatable ? TRIES : 1;
    for (let attempt = 1; ; attempt += 1) {
      const limit = lagTolerantTimeout({ limitMs: this.#deps.timeoutMs ?? 10_000, now: this.#deps.now });
      try {
        const response = await this.#deps.fetch(`${API}${path}`, {
          method,
          headers: {
            authorization: `Bearer ${token}`,
            accept: "application/vnd.github+json",
            "x-github-api-version": "2022-11-28",
            "user-agent": "parks-and-recs-rosa",
            // A fresh connection for every call. A kept-open one that sat unused while the office was busy is
            // already closed by GitHub's side, and the next call on it fails with a reset or closed socket.
            connection: "close",
            ...(body === undefined ? {} : { "content-type": "application/json" }),
          },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
          signal: limit.signal,
        });
        if (BUSY.has(response.status) && attempt < tries) {
          await (this.#deps.sleep ?? wait)(PAUSES_MS[attempt - 1] ?? 900);
          continue;
        }
        // Still busy on the last try of a repeatable read: that is not an answer about the project. Saying so
        // keeps a busy GitHub from being read as "App not installed", "no rules" or "no tags".
        if (BUSY.has(response.status) && repeatable)
          throw new ReleaseReadError(
            `GitHub was busy, try again in a minute (reading ${readLabel(bare)})`,
            new Error(`GitHub answered ${String(response.status)}`),
          );
        const text = await response.text();
        return { status: response.status, body: parseJson(text) };
      } catch (error) {
        if (error instanceof ReleaseReadError) throw error;
        if (attempt >= tries)
          throw new ReleaseReadError(`${explainNetworkError(error)} (reading ${readLabel(bare)})`, error);
        await (this.#deps.sleep ?? wait)(PAUSES_MS[attempt - 1] ?? 900);
      } finally {
        limit.done();
      }
    }
  }

  /** A short-lived token for this repository, or undefined when the App is not installed there. */
  async #installationToken(repo: string): Promise<string | undefined> {
    const cached = this.#tokens.get(repo);
    if (cached !== undefined && cached.until > this.#deps.now()) return cached.token;
    const jwt = this.#appJwt();
    const found = await this.#call("GET", `/repos/${repo}/installation`, jwt);
    if (found.status === 401)
      throw new RosaSetupError(
        "GitHub refused Rosa's App sign-in (check that the App ID and key file belong together, and the computer's clock)",
      );
    const id = (found.body as { id?: unknown }).id;
    if (found.status !== 200 || typeof id !== "number") return undefined;
    const minted = await this.#call("POST", `/app/installations/${String(id)}/access_tokens`, jwt, {}, true);
    const token = (minted.body as { token?: unknown }).token;
    if (minted.status >= 300 || typeof token !== "string") return undefined;
    this.#tokens.set(repo, { token, until: this.#deps.now() + 50 * 60 * 1000 });
    return token;
  }

  async #get<T>(path: string, token: string): Promise<T | undefined> {
    const answer = await this.#call("GET", path, token);
    return answer.status === 200 ? (answer.body as T) : undefined;
  }

  /** Runs one stage of the look. A surprise inside it (not a named read failure) is named by the stage. */
  async #stage<T>(what: string, run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (error) {
      if (error instanceof ReleaseReadError || error instanceof GitHubRefusal) throw error;
      throw new ReleaseReadError(`Rosa could not make sense of GitHub's answer about ${what}`, error);
    }
  }

  /** A read the release cannot go on without: when GitHub does not give a 200, the answer's number is the reason. */
  async #must<T>(path: string, token: string, what: string): Promise<T> {
    const answer = await this.#call("GET", path, token);
    if (answer.status !== 200)
      throw new Error(`GitHub answered ${String(answer.status)} when Rosa read ${what}`);
    return answer.body as T;
  }

  /** Every tag name, a hundred a page (at most 20 pages), so an old version is never missed by the new-version check. */
  async #allTags(repo: string, token: string): Promise<string[]> {
    const names: string[] = [];
    for (let page = 1; page <= 20; page += 1) {
      const rows = await this.#get<{ name: string }[]>(
        `/repos/${repo}/tags?per_page=100&page=${String(page)}`,
        token,
      );
      if (rows === undefined) break;
      names.push(...rows.map((t) => t.name));
      if (rows.length < 100) break;
    }
    return names;
  }

  /** Only the commit the main line points at now: two reads after sign-in. */
  async headOf(repo: string): Promise<string> {
    if (!REPO_NAME.test(repo)) throw new Error("not a plain owner/name");
    const access = await this.#installationToken(repo);
    if (access === undefined) throw new GitHubRefusal("Rosa's App is not installed on this project");
    const token = access;
    const info = await this.#must<{ default_branch: string }>(`/repos/${repo}`, token, "the project");
    const head = await this.#must<{ sha: string }>(
      `/repos/${repo}/commits/${info.default_branch}`,
      token,
      "the main line",
    );
    return head.sha;
  }

  /** The App's own page on GitHub (for the connect card's install button). Only the address is returned. */
  async appPage(): Promise<string> {
    const answer = await this.#call("GET", "/app", this.#appJwt());
    const url = (answer.body as { html_url?: unknown }).html_url;
    if (answer.status !== 200 || typeof url !== "string")
      throw new Error("GitHub gave no address for the App");
    return url;
  }

  /**
   * The three facts that decide whether a project is connected, and nothing more (rosa-connect-new-repos). Read
   * only, and cheap: a project the App is not on costs one call. Unlike `inspect` it is fine for a project that is
   * not on Rosa's list yet, because it never reads releases, tags or checks.
   */
  async readConnection(repo: string): Promise<ProjectReads> {
    if (!REPO_NAME.test(repo)) throw new Error("not a plain owner/name");
    const access = await this.#installationToken(repo);
    if (access === undefined) return { installed: false, requiresPullRequest: false, appCanBypass: false };
    const token = access;
    const info = await this.#must<{ default_branch: string }>(`/repos/${repo}`, token, "the project");
    const rules = await this.#stage("the main-line rules", () =>
      this.#get<{ type: string }[]>(`/repos/${repo}/rules/branches/${info.default_branch}`, token),
    );
    const appCanBypass = await this.#stage("the rulesets", () => this.#appCanBypass(repo, token));
    return {
      installed: true,
      requiresPullRequest: rules?.some((r) => r.type === "pull_request") ?? false,
      appCanBypass,
      otherRule: (rules?.length ?? 0) > 0 && !(rules?.some((r) => r.type === "pull_request") ?? false),
    };
  }

  async inspect(repo: string): Promise<ReleaseFacts> {
    if (!REPO_NAME.test(repo)) throw new Error("not a plain owner/name");
    const access = await this.#installationToken(repo);
    if (access === undefined) return { ...EMPTY, installed: false };
    const token = access;
    const info = await this.#must<{ default_branch: string }>(`/repos/${repo}`, token, "the project");
    const branch = info.default_branch;
    const head = await this.#must<{ sha: string }>(
      `/repos/${repo}/commits/${branch}`,
      token,
      "the main line",
    );
    const sha = head.sha;

    const rules = await this.#stage("the main-line rules", () =>
      this.#get<{ type: string }[]>(`/repos/${repo}/rules/branches/${branch}`, token),
    );
    const appCanBypass = await this.#stage("the rulesets", () => this.#appCanBypass(repo, token));
    const tags = await this.#stage("the tag list", () => this.#allTags(repo, token));
    const lastTag = tags
      .filter((t) => VERSION_STYLE.test(t))
      .sort(compareVersions)
      .at(-1);
    const [openPulls, since, workflows] = await Promise.all([
      this.#get<{ number: number; labels: { name: string }[] }[]>(
        `/repos/${repo}/pulls?state=open&per_page=100`,
        token,
      ),
      this.#stage("the merged work since the last release", () =>
        this.#sinceLastTag(repo, token, lastTag, sha),
      ),
      this.#stage("the workflow files", () => this.#releaseWorkflows(repo, token)),
    ]);
    return {
      defaultBranch: branch,
      headSha: sha,
      installed: true,
      requiresPullRequest: rules?.some((r) => r.type === "pull_request") ?? false,
      appCanBypass,
      mainChecks: await this.#stage("the main line's checks", () => this.#mainChecks(repo, sha, token)),
      lastTag,
      existingTags: tags,
      commitsSinceLastTag: since.commits,
      openBlockers: (openPulls ?? [])
        .filter((p) => p.labels.some((l) => l.name === "release-blocker"))
        .map((p) => p.number),
      openPulls: (openPulls ?? []).map((p) => p.number),
      releaseWorkflows: workflows,
      // Not read yet: the real-call check (task 1.2) confirms where GitHub reports this.
      immutableReleases: false,
      mergedPulls: since.merged,
    };
  }

  /** True when the App is on a rule's bypass list, or when the list cannot be read (fail closed). */
  async #appCanBypass(repo: string, token: string): Promise<boolean> {
    const list = await this.#get<{ id: number; target?: string }[]>(`/repos/${repo}/rulesets`, token);
    if (list === undefined) return true;
    for (const { id } of list) {
      const rule = await this.#get<{
        enforcement?: string;
        bypass_actors?: { actor_type: string; actor_id: number }[];
      }>(`/repos/${repo}/rulesets/${String(id)}`, token);
      if (rule === undefined) return true;
      if (
        rule.bypass_actors?.some(
          (a) => a.actor_type === "Integration" && String(a.actor_id) === this.#deps.appId,
        )
      )
        return true;
    }
    return false;
  }

  async #mainChecks(repo: string, sha: string, token: string): Promise<ReleaseFacts["mainChecks"]> {
    const runs = await this.#get<{ check_runs: { status: string; conclusion: string | null }[] }>(
      `/repos/${repo}/commits/${sha}/check-runs?per_page=100`,
      token,
    );
    const status = await this.#get<{ state: string; statuses: unknown[] }>(
      `/repos/${repo}/commits/${sha}/status`,
      token,
    );
    if (runs === undefined || status === undefined) return "unknown";
    const bad = (c: string | null) => c !== null && !["success", "neutral", "skipped"].includes(c);
    if (
      runs.check_runs.some((r) => r.status === "completed" && bad(r.conclusion)) ||
      status.state === "failure" ||
      status.state === "error"
    )
      return "failing";
    if (
      runs.check_runs.some((r) => r.status !== "completed") ||
      (status.statuses.length > 0 && status.state === "pending")
    )
      return "running";
    return runs.check_runs.length > 0 || status.statuses.length > 0 ? "green" : "unknown";
  }

  async #sinceLastTag(
    repo: string,
    token: string,
    lastTag: string | undefined,
    sha: string,
  ): Promise<{ commits: number; merged: PullSummary[] }> {
    let after = 0;
    let commits = 1;
    if (lastTag !== undefined) {
      const tagged = await this.#get<{ commit: { committer: { date: string } } }>(
        `/repos/${repo}/commits/${lastTag}`,
        token,
      );
      after = tagged === undefined ? Number.POSITIVE_INFINITY : Date.parse(tagged.commit.committer.date);
      const compared = await this.#get<{ ahead_by: number }>(
        `/repos/${repo}/compare/${lastTag}...${sha}`,
        token,
      );
      commits = compared?.ahead_by ?? 0;
    }
    const closed =
      (await this.#get<
        { number: number; title: string; body: string | null; html_url: string; merged_at: string | null }[]
      >(`/repos/${repo}/pulls?state=closed&sort=updated&direction=desc&per_page=50`, token)) ?? [];
    const merged = closed
      .filter((p) => p.merged_at !== null && Date.parse(p.merged_at) > after)
      .map((p) => ({ number: p.number, title: p.title, body: p.body ?? "", url: p.html_url }));
    return { commits, merged };
  }

  /** Names of workflows that start on a release, so the card can say what a release will set off. */
  async #releaseWorkflows(repo: string, token: string): Promise<string[]> {
    const files =
      (await this.#get<{ name: string }[]>(`/repos/${repo}/contents/.github/workflows`, token)) ?? [];
    const names: string[] = [];
    for (const file of files.filter((f) => /^[A-Za-z0-9._-]+\.ya?ml$/.test(f.name))) {
      const content = await this.#get<{ content?: string }>(
        `/repos/${repo}/contents/.github/workflows/${file.name}`,
        token,
      );
      const text = Buffer.from(content?.content ?? "", "base64").toString("utf8");
      if (/^\s*release\s*:/m.test(text)) names.push(/^name:\s*(.+)$/m.exec(text)?.[1]?.trim() ?? file.name);
    }
    return names;
  }

  /** Read only: the names and states of the files attached to one release. Nothing about them is downloaded. */
  async readInstallFiles(repo: string, tag: string): Promise<InstallRead> {
    if (!REPO_NAME.test(repo)) throw new Error("not a plain owner/name");
    if (!VERSION_STYLE.test(tag)) throw new Error("not a plain version tag");
    const access = await this.#installationToken(repo);
    if (access === undefined) throw new GitHubRefusal("Rosa's App is not installed on this project");
    const token = access;
    const answer = await this.#call("GET", `/repos/${repo}/releases/tags/${tag}`, token);
    if ([401, 403, 404].includes(answer.status)) throw new GitHubRefusal(`status ${String(answer.status)}`);
    if (answer.status !== 200) throw new Error(`GitHub answered ${String(answer.status)}`);
    const list = (answer.body as { assets?: unknown }).assets;
    const assets = Array.isArray(list) ? (list as { name?: unknown; state?: unknown }[]) : [];
    return {
      assets: assets
        .filter((a) => typeof a.name === "string" && typeof a.state === "string")
        .map((a) => ({ name: a.name as string, state: a.state as string })),
    };
  }

  async createRelease(call: PublishCall): Promise<{ url: string }> {
    if (!REPO_NAME.test(call.repo)) throw new Error("not a plain owner/name");
    const access = await this.#installationToken(call.repo);
    if (access === undefined) throw new GitHubRefusal("Rosa's App is not installed on this project");
    const token = access;
    const last = await this.#get<{ name?: string | null }>(`/repos/${call.repo}/releases/latest`, token);
    const answer = await this.#call("POST", `/repos/${call.repo}/releases`, token, {
      tag_name: call.version,
      target_commitish: call.sha,
      name: releaseTitle(last?.name ?? undefined, call.version, call.repo),
      body: call.notes,
      draft: call.draft,
    });
    const reason = (answer.body as { message?: string }).message ?? `status ${String(answer.status)}`;
    if ([401, 403, 404, 422].includes(answer.status)) throw new GitHubRefusal(reason);
    if (answer.status >= 300) throw new Error(`GitHub answered ${String(answer.status)}`);
    const link = (answer.body as { html_url?: unknown }).html_url;
    return { url: typeof link === "string" ? link : "" };
  }
}

const EMPTY: ReleaseFacts = {
  defaultBranch: "",
  headSha: "",
  installed: false,
  requiresPullRequest: false,
  appCanBypass: false,
  mainChecks: "unknown",
  lastTag: undefined,
  existingTags: [],
  commitsSinceLastTag: 0,
  openBlockers: [],
  openPulls: [],
  releaseWorkflows: [],
  immutableReleases: false,
  mergedPulls: [],
};

function parseJson(text: string): unknown {
  try {
    return text === "" ? {} : (JSON.parse(text) as unknown);
  } catch {
    return {};
  }
}

const numbers = (tag: string): [number, number, number] => {
  const [major = 0, minor = 0, patch = 0] = tag.slice(1).split(".").map(Number);
  return [major, minor, patch];
};

function compareVersions(a: string, b: string): number {
  const [a1, a2, a3] = numbers(a);
  const [b1, b2, b3] = numbers(b);
  return a1 - b1 || a2 - b2 || a3 - b3;
}
