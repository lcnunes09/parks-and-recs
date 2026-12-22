import { useEffect, useRef, useState } from "react";
import { capLines, pullRequestBadge, pullRequestUrl, type PullRequestLines } from "@parks-and-recs/core";
import { PullRequestLine } from "./PullRequestLine.tsx";

const ICON = {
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

/** A small chevron: right when the folded line is closed, down when it is open (no turning animation). */
function Chevron({ open }: { readonly open: boolean }) {
  return (
    <svg {...ICON}>
      <path d={open ? "M3 4.5l3 3 3-3" : "M4.5 3l3 3-3 3"} />
    </svg>
  );
}

/** "1 merged", "2 merged · 1 closed": what the folded line says about the ended pull requests. */
function endedWords(merged: number, closed: number): string {
  return [merged > 0 ? `${String(merged)} merged` : "", closed > 0 ? `${String(closed)} closed` : ""]
    .filter((part) => part !== "")
    .join(" · ");
}

/** The same counts as one phrase for a screen reader: "2 more open and 1 merged". */
function spokenParts(parts: readonly string[]): string {
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1] ?? ""}`;
}

/**
 * Every pull request of a thread under its title (show-one-line-per-pull-request): one line for each open one, with
 * its own badge and chip, then one quiet folded line for the ended ones, and a counted tail line when there are more
 * than three lines. A thread with one pull request draws exactly the single line it always did. Nothing animates and
 * the open state is local to the row, so no other row moves.
 */
export function PullRequestLinesView({
  lines,
  hideReady = false,
}: {
  readonly lines: PullRequestLines;
  /** The row's own line already says "Ready to merge", so the chips are not repeated. */
  readonly hideReady?: boolean;
}) {
  const [all, setAll] = useState(false);
  const [endedOpen, setEndedOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  // A row that grew keeps itself in view: only when the owner opened something, never on the first draw.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    // jsdom (the tests' browser) has no scrollIntoView, so it is looked for rather than assumed.
    const el: { scrollIntoView?: (options: ScrollIntoViewOptions) => void } | null = box.current;
    el?.scrollIntoView?.({ block: "nearest" });
  }, [all, endedOpen]);

  if (lines.open.length === 0 && lines.ended.length === 0) return null;
  const capped = capLines(lines, all);
  // One line alone is drawn exactly as a single pull request always was; more lines get tap room and spacing.
  const several =
    capped.open.length + (capped.folded !== undefined ? 1 : 0) + (capped.tail !== undefined ? 1 : 0) > 1;
  return (
    <div className={several ? "pr-lines several" : "pr-lines"} ref={box}>
      {capped.open.map((line) => {
        const href = pullRequestUrl(line.ref);
        const badge = pullRequestBadge(line.ref);
        if (href === undefined || badge === undefined) return null;
        return (
          <PullRequestLine
            key={line.ref.toLowerCase()}
            pullRequest={{ href, badge }}
            status={line.status}
            {...(line.unread !== undefined ? { unread: line.unread } : {})}
            {...(line.readMinutes !== undefined ? { readMinutesAgo: line.readMinutes } : {})}
            hideReady={hideReady}
            {...(lines.spansRepos ? { repoName: line.repoName } : {})}
          />
        );
      })}
      {capped.tail !== undefined && (
        <button
          type="button"
          className="pr-tail"
          aria-expanded="false"
          aria-label={`Show ${spokenParts([
            `${String(capped.tail.moreOpen)} more open`,
            ...(capped.tail.merged > 0 ? [`${String(capped.tail.merged)} merged`] : []),
            ...(capped.tail.closed > 0 ? [`${String(capped.tail.closed)} closed`] : []),
          ])} pull requests`}
          onClick={() => {
            setAll(true);
          }}
        >
          {`+${String(capped.tail.moreOpen)} more open${
            capped.tail.merged + capped.tail.closed > 0
              ? ` · ${endedWords(capped.tail.merged, capped.tail.closed)}`
              : ""
          }`}
        </button>
      )}
      {capped.folded !== undefined && (
        <button
          type="button"
          className="pr-tail pr-folded"
          aria-expanded={endedOpen}
          aria-label={`${endedOpen ? "Hide" : "Show"} ${endedWords(capped.folded.merged, capped.folded.closed)} pull requests`}
          onClick={() => {
            setEndedOpen((open) => !open);
          }}
        >
          <Chevron open={endedOpen} />
          <span>{endedWords(capped.folded.merged, capped.folded.closed)}</span>
        </button>
      )}
      {endedOpen &&
        capped.folded !== undefined &&
        lines.ended.map((line) => {
          const href = pullRequestUrl(line.ref);
          const badge = pullRequestBadge(line.ref);
          if (href === undefined || badge === undefined) return null;
          return (
            <p className="pr-line pr-ended" key={line.ref.toLowerCase()}>
              <svg {...ICON}>
                <path d={line.kind === "merged" ? "M2.5 6.5l2.5 2.5 4.5-5.5" : "M3 3l6 6M9 3l-6 6"} />
              </svg>
              <a className="link-pill" href={href} target="_blank" rel="noreferrer noopener">
                {badge}
              </a>
              {lines.spansRepos && <span className="pr-repo">{line.repoName}</span>}
              <span className="pr-ended-word">{line.kind}</span>
            </p>
          );
        })}
      {all && capped.tail === undefined && lines.open.length > 2 && (
        <button
          type="button"
          className="pr-tail"
          aria-expanded="true"
          aria-label="Show fewer pull requests"
          onClick={() => {
            setAll(false);
          }}
        >
          Show fewer
        </button>
      )}
    </div>
  );
}
