import { errorTrace, explainNetworkError } from "./network-reason.ts";
import { type ApprovalLedger, type ReleaseDetails } from "./approval.ts";
import { missingStep, runChecks, type CheckResult, type ReleaseAsk } from "./checks.ts";
import {
  GitHubRefusal,
  REPO_NAME,
  ReleaseReadError,
  RosaSetupError,
  type GitHubPort,
  type PullSummary,
  type ReleaseFacts,
} from "./github-port.ts";
import type { ReleaseHistory } from "./history.ts";

export type PublishResult =
  | { readonly status: "published"; readonly url: string }
  | { readonly status: "drafted"; readonly url: string; readonly reason: string }
  | { readonly status: "stopped"; readonly reason: string; readonly checks?: readonly CheckResult[] };

/** What the office shows about one project, from one read-only look. */
export interface ProjectView {
  readonly repo: string;
  readonly connected: boolean;
  /** The first missing connection step, in plain words. */
  readonly missing: string;
  readonly mainChecks: "green" | "failing" | "running" | "unknown";
  readonly headSha?: string;
  readonly lastTag?: string;
  readonly releaseWorkflows: readonly string[];
  readonly immutableReleases: boolean;
  /** Only when an ask was given: the checks for that version and notes, and the merged work since the last release. */
  readonly checks?: readonly CheckResult[];
  readonly mergedPulls?: readonly PullSummary[];
  readonly commitsSinceLastTag?: number;
}

export interface ReleaseDoorDeps {
  readonly github: GitHubPort;
  readonly ledger: ApprovalLedger;
  readonly history: ReleaseHistory;
  /** The projects the owner connected to Rosa, as "owner/name". Nothing else is ever touched. */
  readonly allowList: { includes(repo: string): boolean };
  /** Where a read that failed is told to the owner's terminal (the card and History carry the plain reason). */
  readonly log?: (line: string) => void;
}

/**
 * The one place Rosa's power on GitHub lives. It has two verbs: `inspect` (read-only) and `publish`. Rosa passes
 * data (a project name, a version, notes), never a web address or a method, so no instruction to her can make the
 * office merge, edit a file or delete anything. GitHub's own refusal is final.
 */
export class ReleaseDoor {
  readonly #deps: ReleaseDoorDeps;

  constructor(deps: ReleaseDoorDeps) {
    this.#deps = deps;
  }

  /** Tells the owner's terminal. A broken log can never break a release. */
  #say(line: string): void {
    try {
      this.#deps.log?.(line);
    } catch {
      /* the terminal is not worth stopping for */
    }
  }

  #allowed(repo: string): boolean {
    return REPO_NAME.test(repo) && this.#deps.allowList.includes(repo);
  }

  /**
   * A read-only look. With an ask, the checks for it are included; the ask may be made from what was just read
   * (the proposed version and notes depend on the merged work), so the project is read once.
   */
  async inspect(
    repo: string,
    ask?: ReleaseAsk | ((read: ReleaseFacts) => Promise<ReleaseAsk>),
  ): Promise<ProjectView> {
    const { github, history } = this.#deps;
    const empty = {
      repo,
      connected: false,
      mainChecks: "unknown" as const,
      releaseWorkflows: [],
      immutableReleases: false,
    };
    if (!this.#allowed(repo)) return { ...empty, missing: "This project is not connected to Rosa." };
    let facts: ReleaseFacts;
    try {
      facts = await github.inspect(repo);
    } catch (error) {
      history.add({ action: "inspect", repo, result: "stopped", reason: message(error) });
      this.#say(`Rosa could not read ${repo}: ${message(error)} (${errorTrace(error)}).`);
      // Say the real reason (already plain and free of tokens or addresses), so Check again never hides it.
      return { ...empty, missing: `${message(error)}.` };
    }
    // From here GitHub has answered. A failure now is Rosa's own (the notes, the checks), and must not blame GitHub.
    try {
      const missing = missingStep(facts);
      const asked = typeof ask === "function" ? await ask(facts) : ask;
      history.add({ action: "inspect", repo, result: "ok" });
      return {
        repo,
        connected: missing === "",
        missing,
        mainChecks: facts.mainChecks,
        headSha: facts.headSha,
        ...(facts.lastTag === undefined ? {} : { lastTag: facts.lastTag }),
        releaseWorkflows: facts.releaseWorkflows,
        immutableReleases: facts.immutableReleases,
        ...(asked === undefined
          ? {}
          : {
              checks: runChecks(facts, asked),
              mergedPulls: facts.mergedPulls,
              commitsSinceLastTag: facts.commitsSinceLastTag,
            }),
      };
    } catch (error) {
      // The card stays plain; the error's kind goes to History and the terminal. Its text never does (it could quote a path).
      const trace = errorTrace(error);
      history.add({
        action: "inspect",
        repo,
        result: "stopped",
        reason: `Rosa read GitHub but could not prepare the card (${trace})`,
      });
      this.#say(`Rosa could not prepare the card for ${repo} (${trace}).`);
      return {
        ...empty,
        missing: "Rosa read GitHub but could not prepare the card. The details are in the office terminal.",
      };
    }
  }

  async publish(details: ReleaseDetails, asker?: { readonly thread?: string }): Promise<PublishResult> {
    const { github, ledger, history } = this.#deps;
    const log = (
      result: "published" | "drafted" | "stopped" | "refused",
      approval: "card" | "thread" | undefined,
      extra: { reason?: string; link?: string } = {},
    ): void => {
      history.add({
        action: "publish",
        repo: details.repo,
        version: details.version,
        sha: details.sha,
        ...(approval === undefined ? {} : { approval }),
        result,
        ...extra,
        // Only a real publish is tied to a thread, so the history never claims an ask for a stop or a draft.
        ...(result === "published" && asker?.thread !== undefined ? { thread: asker.thread } : {}),
      });
    };
    const stop = (reason: string, checks?: readonly CheckResult[]): PublishResult => {
      log("stopped", undefined, { reason });
      return { status: "stopped", reason, ...(checks === undefined ? {} : { checks }) };
    };

    if (!this.#allowed(details.repo)) return stop("This project is not connected to Rosa.");
    const approval = ledger.takeRecord(details);
    if (approval === undefined) return stop("The owner has not approved this version, commit and notes.");

    // The owner saw the full checks on the card. Here Rosa only confirms the main line is still the commit they
    // approved; Check again re-runs everything. (spec: Release re-checks only that the main line has not moved)
    let head;
    try {
      head = await github.headOf(details.repo);
    } catch (error) {
      return this.#draft(details, approval.via, `${message(error)}.`, log);
    }
    if (head !== details.sha) {
      return stop(
        "The main line moved after the owner's OK, so the approved commit is not the latest. Asking again.",
      );
    }

    try {
      const { url } = await github.createRelease({ ...details, draft: false });
      log("published", approval.via, { link: url });
      return { status: "published", url };
    } catch (error) {
      if (error instanceof GitHubRefusal) {
        log("refused", approval.via, { reason: error.message });
        return { status: "stopped", reason: `GitHub refused: ${error.message}` };
      }
      return this.#draft(details, approval.via, `Publishing failed: ${message(error)}.`, log);
    }
  }

  async #draft(
    details: ReleaseDetails,
    via: "card" | "thread",
    reason: string,
    log: (
      result: "drafted" | "stopped",
      approval: "card" | "thread" | undefined,
      extra: { reason?: string; link?: string },
    ) => void,
  ): Promise<PublishResult> {
    try {
      const { url } = await this.#deps.github.createRelease({ ...details, draft: true });
      log("drafted", via, { reason, link: url });
      return { status: "drafted", url, reason };
    } catch (error) {
      const why = `${reason} A draft could not be saved either: ${message(error)}.`;
      log("stopped", via, { reason: why });
      return { status: "stopped", reason: why };
    }
  }
}

const message = (error: unknown): string =>
  error instanceof GitHubRefusal || error instanceof RosaSetupError || error instanceof ReleaseReadError
    ? error.message
    : explainNetworkError(error);
