import { isPullRequestRef, type RunsIn } from "../events/index.ts";
import { threadUrl } from "./answer-place.ts";

/** The GitHub address of a pull request, built here from "owner/repo#number" alone (never from a carried address). */
export function pullRequestUrl(ref: string): string | undefined {
  if (!isPullRequestRef(ref)) return undefined;
  const [repository, number] = ref.split("#") as [string, string];
  return `https://github.com/${repository}/pull/${number}`;
}

/**
 * Where "Show me" goes (spec: show-me-opens-pr-or-thread):
 * - `pull-request`: the work is a pull request; `threadHref` is also set when the thread is known too.
 * - `thread`: no pull request, but the Claude thread is known.
 * - `office`: neither is known, so the button brings up the teammate and the entry says so in `note`.
 */
export type ShowMeTarget =
  | { readonly kind: "pull-request"; readonly href: string; readonly threadHref?: string }
  | { readonly kind: "thread"; readonly href: string }
  | { readonly kind: "office"; readonly note: string };

/** What the resolver needs of an entry: where it runs, its thread and its pull request. */
export interface ShowMeSession {
  readonly runsIn?: RunsIn | undefined;
  readonly threadId?: string | undefined;
  readonly pullRequest?: string | undefined;
}

/** The words an entry shows when there is nothing to open. */
export const NO_LINK_NOTE = "No link yet";

/** One rule for every entry that has a "Show me" (For you and Needs you), so they can never disagree. */
export function showMeTarget(session: ShowMeSession): ShowMeTarget {
  const pullRequest = session.pullRequest === undefined ? undefined : pullRequestUrl(session.pullRequest);
  const thread =
    session.runsIn === "cloud" && session.threadId !== undefined ? threadUrl(session.threadId) : undefined;
  if (pullRequest !== undefined) {
    return thread === undefined
      ? { kind: "pull-request", href: pullRequest }
      : { kind: "pull-request", href: pullRequest, threadHref: thread };
  }
  if (thread !== undefined) return { kind: "thread", href: thread };
  return { kind: "office", note: NO_LINK_NOTE };
}
