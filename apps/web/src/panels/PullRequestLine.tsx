import type { PullRequestHealthStatus, PullRequestUnreadReason } from "@parks-and-recs/core";
import { NotReadNote } from "./NotReadNote.tsx";

/** The words of each status: the same on a thread row and on Board, with no check names or reasons. */
export function healthWords(status: PullRequestHealthStatus): string {
  switch (status) {
    case "conflicts":
      return "Needs an update from main";
    case "failing":
      return "Checks failing";
    case "running":
      return "Checks running";
    case "ready":
      return "Ready to merge";
  }
}

/** One small decorative icon per status, so the four never rely on colour alone. */
export function HealthIcon({ status }: { readonly status: PullRequestHealthStatus }) {
  const common = {
    width: 12,
    height: 12,
    viewBox: "0 0 12 12",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    focusable: false,
  };
  if (status === "ready")
    return (
      <svg {...common}>
        <path d="M2.5 6.5l2.5 2.5 4.5-5.5" />
      </svg>
    );
  if (status === "running")
    // A still clock: a ring with two hands. Nothing on it moves.
    return (
      <svg {...common}>
        <circle cx="6" cy="6" r="4.2" />
        <path d="M6 3.6V6l1.7 1" />
      </svg>
    );
  if (status === "failing")
    return (
      <svg {...common}>
        <path d="M3 3l6 6M9 3l-6 6" />
      </svg>
    );
  return (
    <svg {...common}>
      <path d="M6 2v5M6 10.2v.1" />
    </svg>
  );
}

/**
 * The pull request line under a title (show-pull-request-health): the badge, which opens the pull request, then one
 * quiet chip ("Checks running" may add how old its reading is). The line is there for every pull request badge, with or without a chip, so a status coming or going never
 * changes the row's height. The chip is plain information: not a link or button, no tab stop, no hover text, and no
 * live region, so a change is not announced. A screen reader gets the badge and the status as one phrase.
 */
export function PullRequestLine({
  pullRequest,
  status,
  hideReady = false,
  repoName,
  readMinutesAgo,
  unread,
}: {
  readonly pullRequest: { readonly href: string; readonly badge: string };
  readonly status?: PullRequestHealthStatus | undefined;
  /** The row's own line already says "Ready to merge", so the chip is not repeated. */
  readonly hideReady?: boolean;
  /** The repository's name, only on a row whose pull requests span repositories. */
  readonly repoName?: string | undefined;
  /** "Checks running" only: how many minutes behind its reading is, when that is more than 5. */
  readonly readMinutesAgo?: number | undefined;
  /** Why this open pull request has no status; the quiet "Checks not read" line takes the chip's place. */
  readonly unread?: PullRequestUnreadReason | undefined;
}) {
  const shown = status !== undefined && !(hideReady && status === "ready") ? status : undefined;
  return (
    <p className="pr-line">
      <a
        className="link-pill"
        href={pullRequest.href}
        target="_blank"
        rel="noreferrer noopener"
        {...(shown !== undefined || repoName !== undefined
          ? {
              "aria-label": `${pullRequest.badge}${repoName !== undefined ? ` in ${repoName}` : ""}${
                shown !== undefined ? `, ${healthWords(shown)}` : ""
              }`,
            }
          : {})}
      >
        {pullRequest.badge}
      </a>
      {repoName !== undefined && <span className="pr-repo">{repoName}</span>}
      {shown !== undefined && (
        <span className={`pr-chip pr-${shown}`} aria-hidden="true">
          <HealthIcon status={shown} />
          {healthWords(shown)}
          {shown === "running" && readMinutesAgo !== undefined && (
            <span className="pr-age"> · read {readMinutesAgo} min ago</span>
          )}
        </span>
      )}
      {status === undefined && unread !== undefined && <NotReadNote reason={unread} />}
    </p>
  );
}
