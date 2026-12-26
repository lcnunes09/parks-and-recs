import type { ProjectReads } from "./connection-pieces.ts";
import type { GitHubPort, PublishCall, ReleaseFacts } from "./github-port.ts";

/** Facts for a healthy, connected project: tests change one field at a time. */
export const HEALTHY: ReleaseFacts = {
  defaultBranch: "main",
  headSha: "a".repeat(40),
  installed: true,
  requiresPullRequest: true,
  appCanBypass: false,
  mainChecks: "green",
  lastTag: "v1.0.0",
  existingTags: ["v1.0.0"],
  commitsSinceLastTag: 3,
  openBlockers: [],
  openPulls: [],
  releaseWorkflows: [],
  immutableReleases: false,
  mergedPulls: [
    { number: 7, title: "feat: add a thing", body: "Adds a thing.", url: "https://github.com/o/r/pull/7" },
  ],
};

/** A pretend GitHub for tests: it records every call and never touches the network. */
export class FakeGitHub implements GitHubPort {
  facts: ReleaseFacts = HEALTHY;
  readonly published: PublishCall[] = [];
  failInspect = false;
  /** What a failing inspect throws, when it should be something other than the bare default. */
  inspectError: Error | undefined;
  /** The next head reads fail (with `headError` when set). */
  failHead = false;
  headError: Error | undefined;
  inspected = 0;
  headReads = 0;
  refuse = false;
  /** A server hiccup (not a refusal) for the next calls: the first `failCreates` creates fail. */
  failCreates = 0;

  /** What `readConnection` answers; tests change it to play a project through its install and rule. */
  connection: ProjectReads = { installed: true, requiresPullRequest: true, appCanBypass: false };
  connectionReads = 0;
  failConnection = false;

  readConnection(): Promise<ProjectReads> {
    this.connectionReads += 1;
    return this.failConnection
      ? Promise.reject(new Error("GitHub did not answer"))
      : Promise.resolve(this.connection);
  }

  headOf(): Promise<string> {
    this.headReads += 1;
    if (this.headError !== undefined) return Promise.reject(this.headError);
    if (this.failHead) return Promise.reject(new Error("GitHub did not answer"));
    return Promise.resolve(this.facts.headSha);
  }

  inspect(): Promise<ReleaseFacts> {
    this.inspected += 1;
    return this.failInspect
      ? Promise.reject(this.inspectError ?? new Error("GitHub did not answer"))
      : Promise.resolve(this.facts);
  }

  createRelease(call: PublishCall): Promise<{ url: string }> {
    if (this.failCreates > 0) {
      this.failCreates -= 1;
      return Promise.reject(new Error("GitHub answered 502"));
    }
    if (this.refuse) return Promise.reject(new GitHubRefusal("Resource not accessible by integration"));
    this.published.push(call);
    return Promise.resolve({ url: `https://github.com/${call.repo}/releases/tag/${call.version}` });
  }
}

import { GitHubRefusal } from "./github-port.ts";
