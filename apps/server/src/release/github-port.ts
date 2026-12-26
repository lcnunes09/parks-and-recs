import type { ProjectReads } from "./connection-pieces.ts";

/** What Rosa's door may ask GitHub. Two verbs only: look (read-only) and create a release. */

export interface PullSummary {
  readonly number: number;
  readonly title: string;
  readonly body: string;
  readonly url: string;
}

/** Everything the checks need, read in one go. */
export interface ReleaseFacts {
  readonly defaultBranch: string;
  /** The commit the main line points at right now. */
  readonly headSha: string;
  /** Rosa's GitHub App is installed on this repository. */
  readonly installed: boolean;
  /** The main line's rule needs a pull request. */
  readonly requiresPullRequest: boolean;
  /** Rosa's App is on the rule's bypass list (must be false). */
  readonly appCanBypass: boolean;
  readonly mainChecks: "green" | "failing" | "running" | "unknown";
  readonly lastTag: string | undefined;
  readonly existingTags: readonly string[];
  readonly commitsSinceLastTag: number;
  /** Open pull requests labelled release-blocker. */
  readonly openBlockers: readonly number[];
  /** Every open pull request number (to test "must go in first" ones). */
  readonly openPulls: readonly number[];
  /** Names of workflows a published release will start. */
  readonly releaseWorkflows: readonly string[];
  readonly immutableReleases: boolean;
  readonly mergedPulls: readonly PullSummary[];
}

export interface PublishCall {
  /** "owner/name" */
  readonly repo: string;
  readonly version: string;
  /** The exact commit that gets the tag. */
  readonly sha: string;
  readonly notes: string;
  /** A draft creates no tag and publishes nothing. */
  readonly draft: boolean;
}

export interface GitHubPort {
  inspect(repo: string): Promise<ReleaseFacts>;
  /** Only the commit the main line points at now, for the last look before publishing. */
  headOf(repo: string): Promise<string>;
  /** Only the three facts that decide whether a project is connected (read only; fine for an unlisted project). */
  readConnection(repo: string): Promise<ProjectReads>;
  createRelease(call: PublishCall): Promise<{ readonly url: string }>;
}

/** GitHub said no. This is final: the office never tries another way. */
/** One read that failed, named in plain words ("the tag list"), with the real cause kept for the terminal. */
export class ReleaseReadError extends Error {
  constructor(message: string, cause: unknown) {
    super(message, { cause });
    this.name = "ReleaseReadError";
  }
}

/** A problem with Rosa's own setup on this computer (key file, App sign-in). Its words are plain and safe to show. */
export class RosaSetupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RosaSetupError";
  }
}

export class GitHubRefusal extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GitHubRefusal";
  }
}

/** "owner/name" with plain GitHub characters only, so it can never smuggle a path into a call. */
export const REPO_NAME = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;
