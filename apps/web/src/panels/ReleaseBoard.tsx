import { useState } from "react";
import {
  askedWhen,
  heldReasonWords,
  heldTitle,
  historyWords,
  projectColour,
  projectOf,
  releaseHistory,
  releaseNeedsYou,
  requestHistoryLines,
  shortHistory,
  shortThreadId,
  type HeldRequest,
  type ReleaseEntry,
  type ReleaseHistoryRow,
  type ReleasesView,
  type RequestLine,
} from "../office-model/index.ts";
import { connectionLine } from "../office-model/release-connect.ts";
import { ProjectChip } from "./Avatar.tsx";
import { installLineWords } from "../office-model/release-install.ts";
import { Icon } from "./InstallStatus.tsx";
import type { AskedPress } from "./ReleaseCard.tsx";

export interface ReleaseBoardProps {
  readonly view: ReleasesView;
  /** Opens the Release card for a release that waits for you. */
  readonly onReview: (id: string) => void;
  /** "Release this now" on held notes: Rosa runs every check again, then the card opens. */
  readonly onRelease: (id: string) => void;
  readonly onClose: () => void;
  /**
   * Your Open the card anyway or Dismiss on a request the office did not recognise. Left out (as in tests), the
   * buttons are shown but cannot send.
   */
  readonly onAskedPress?: (press: AskedPress) => void;
  /** Opens a project's connect card from the board's "Connecting" list. */
  readonly onOpenConnect?: (repo: string) => void;
  /** The time now. Left out, the clock. */
  readonly now?: number;
}

const whenWords = (at: number): string =>
  new Date(at).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

/** The latest release of each project: version, time, link, and this computer's install line. */
function LatestRelease({ view }: { readonly view: ReleasesView }) {
  const order = [
    ...view.projects,
    ...Object.keys(view.latest).filter((repo) => !view.projects.includes(repo)),
  ];
  const latest = new Map(Object.entries(view.latest));
  const blocks = order.flatMap((repo) => {
    const one = latest.get(repo);
    return one === undefined ? [] : [{ repo, one }];
  });
  if (blocks.length === 0) return null;
  const computer = view.computerName ?? "This computer";
  return (
    <section aria-label="Latest release">
      <h3>Latest release</h3>
      <ul className="latest-list">
        {blocks.map(({ repo, one }) => {
          const line = one.install === undefined ? undefined : installLineWords(one.install);
          return (
            <li key={repo} className="latest-block" aria-label={`${projectOf(repo)} ${one.version}`}>
              <p className="latest-head">
                <Project repo={repo} />
                <strong className="version">{one.version}</strong>
              </p>
              <p className="latest-meta">
                <span className="when">{`Published ${whenWords(one.at)}`}</span>
                {one.link !== undefined && (
                  <a href={one.link} target="_blank" rel="noreferrer">
                    Open ↗
                  </a>
                )}
              </p>
              {line !== undefined && (
                <p className={`install-line ${line.look}`}>
                  <Icon look={line.look} />
                  <span>{`${computer} · ${line.text}`}</span>
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Rows shown before "Show more": a leaked key must not be able to fill the panel. */
const FIRST_ROWS = 5;

const when = (at: number): string =>
  new Date(at).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const approvedBy = (row: ReleaseHistoryRow): string =>
  row.approval === "thread" ? "Your request in a thread" : row.approval === "card" ? "Card" : "";

const REASON_ICON = new Map<string, string>([
  ["Published", "M4 8.5l2.5 2.5L12 5.5"],
  ["Replaced", "M3 6h8M9 3l3 3-3 3M13 10H5M7 7l-3 3 3 3"],
  ["Superseded", "M4 12l4-4 4 4M4 7l4-4 4 4"],
  ["Expired", "M8 3.5v4.5l3 1.5M8 14a6 6 0 1 0 0-12 6 6 0 0 0 0 12z"],
]);

/** The reason chip: a small icon and the word, so colour is never the only signal. Only Published is green. */
function ReasonChip({ word }: { readonly word: string }) {
  return (
    <span className={`release-reason ${word === "Published" ? "good" : "quiet"}`}>
      <svg
        viewBox="0 0 16 16"
        width="12"
        height="12"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        aria-hidden="true"
      >
        <path d={REASON_ICON.get(word) ?? ""} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {word}
    </span>
  );
}

/** Where "Open" goes: a published line to its own release, a superseded line to the version that went out. */
function openLink(row: ReleaseHistoryRow, view: ReleasesView): string | undefined {
  if (row.closed === undefined) return row.link;
  if (row.closed !== "superseded" || row.byVersion === undefined) return undefined;
  const went = releaseHistory(view).find(
    (r) => r.closed === undefined && r.repo === row.repo && r.version === row.byVersion,
  );
  const latest = view.latest[row.repo];
  return went?.link ?? (latest?.version === row.byVersion ? latest.link : undefined);
}

function HistoryText({ row }: { readonly row: ReleaseHistoryRow }) {
  const words = historyWords(row);
  return (
    <span className="history-text">
      <span className="version">{words.line}</span>
      <ReasonChip word={words.chip} />
      {words.sentence !== "" && <span className="why">{words.sentence}</span>}
    </span>
  );
}

function Project({ repo }: { readonly repo: string }) {
  return <ProjectChip name={projectOf(repo)} colour={projectColour(projectOf(repo))} />;
}

/** What you pressed on a held request: the row turns into one plain line saying what happened. */
type Answered = { readonly row: HeldRequest; readonly action: AskedPress["action"]; readonly index: number };

function HeldRow({
  row,
  onPress,
}: {
  readonly row: HeldRequest;
  readonly onPress: ((action: AskedPress["action"]) => void) | undefined;
}) {
  const title = heldTitle(row.version);
  return (
    <li className="held-row" aria-label={`${title}, from an unknown thread`}>
      <p className="held-title">
        <strong>{title}</strong>
        <span className="when">{askedWhen(row.at, Date.now())}</span>
      </p>
      <p className="held-meta">
        <Project repo={row.repo} />
        <span>Says it is the Release keeper</span>
        <span aria-hidden="true">·</span>
        <span>
          {"thread "}
          <span className="mono">{shortThreadId(row.thread)}</span>
        </span>
      </p>
      <p className="held-why">{heldReasonWords(row.reason)}</p>
      {row.line !== undefined && (
        <p className="held-said">
          <span>Said by the thread (not checked):</span>
          <span className="quote">{`“${row.line}”`}</span>
        </p>
      )}
      <div className="held-buttons">
        <button
          type="button"
          className="primary"
          disabled={onPress === undefined}
          onClick={() => {
            onPress?.("open-anyway");
          }}
        >
          Look at the card
        </button>
        <button
          type="button"
          disabled={onPress === undefined}
          onClick={() => {
            onPress?.("dismiss");
          }}
        >
          Dismiss
        </button>
      </div>
    </li>
  );
}

const HELD_ANSWER: Record<AskedPress["action"], string> = {
  "open-anyway": "Card opened. It waits in Needs you. Nothing is published until you press Release.",
  dismiss: "Dismissed. The thread was told it was not accepted.",
};

/** One quiet line for a request that never became a card. */
function requestLineWords(line: RequestLine, now: number): string {
  if (line.kind === "dismissed")
    return `Request dismissed${line.claim === undefined ? "" : ` · ${line.claim}`}`;
  return `Request expired${line.askedAt === undefined ? "" : ` · asked ${askedWhen(line.askedAt, now)}`}${line.version === undefined ? "" : ` · ${line.version}`}`;
}

/**
 * Rosa's release board: what waits for you, what you said Not now to, and a history of every release she made.
 * It holds no notes and no tokens; the card is where you read and decide.
 */
export function ReleaseBoard({
  view,
  onReview,
  onRelease,
  onClose,
  onAskedPress,
  onOpenConnect,
  now,
}: ReleaseBoardProps) {
  const { shown: recent, older } = shortHistory(view);
  const [showOlder, setShowOlder] = useState(false);
  const history = showOlder ? [...recent, ...older] : recent;
  const requestLines = requestHistoryLines(view);
  const stopped = (e: ReleaseEntry) => e.state !== "ready";
  const [answered, setAnswered] = useState<readonly Answered[]>([]);
  const [showAll, setShowAll] = useState(false);
  const clock = now ?? Date.now();
  // The office removes a row as soon as you answer it; the board keeps saying what you did until it closes.
  const live = view.asked.filter((row) => !answered.some((a) => a.row.id === row.id));
  const shown = showAll ? live : live.slice(0, FIRST_ROWS);
  const hidden = live.length - shown.length;
  const list: (HeldRequest | Answered)[] = [...shown];
  for (const done of [...answered].sort((a, b) => a.index - b.index))
    list.splice(Math.min(done.index, list.length), 0, done);
  const answer = (row: HeldRequest, action: AskedPress["action"], index: number) => {
    onAskedPress?.({ action, id: row.id });
    setAnswered((done) => [...done, { row, action, index }]);
  };
  const waiting = releaseNeedsYou(view);
  const open = waiting.length;
  const summary = [
    open > 0 ? `${String(open)} waiting for you` : "",
    view.held.length + live.length > 0 ? `${String(view.held.length + live.length)} held` : "",
  ]
    .filter((part) => part !== "")
    .join(" · ");
  const lines: readonly ({ readonly at: number } & (
    { readonly release: ReleaseHistoryRow } | { readonly request: RequestLine }
  ))[] = [
    ...history.map((release) => ({ at: release.at, release })),
    ...requestLines.map((request) => ({ at: request.at, request })),
  ].sort((a, b) => b.at - a.at);
  return (
    <section className="release-card release-board" role="dialog" aria-label="Release board">
      <header className="release-head">
        <div>
          <h2>Release board</h2>
          <p className="chips">
            <span className="chip">Rosa · Release keeper</span>
            {summary !== "" && <span className="board-sum">{summary}</span>}
          </p>
        </div>
        <button type="button" className="close" aria-label="Close" onClick={onClose}>
          ×
        </button>
      </header>

      <section aria-label="Now">
        <h3>Now</h3>
        {waiting.length === 0 ? (
          <p className="calm">Nothing waiting for you.</p>
        ) : (
          <ul className="board-list">
            {waiting.map((e) => (
              <li key={e.id}>
                <Project repo={e.repo} />
                <span className={stopped(e) ? "state-chip stopped" : "state-chip ready"}>
                  {stopped(e) ? "Stopped" : "Needs you"}
                </span>
                <span className="version">{e.version}</span>
                <button
                  type="button"
                  className="primary"
                  onClick={() => {
                    onReview(e.id);
                  }}
                >
                  {stopped(e) ? "Review" : "Review release"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {view.connecting.some((card) => card.kind === "waiting") && (
        <section aria-label="Connecting">
          <h3>Connecting</h3>
          <ul className="board-list">
            {view.connecting
              .filter((card) => card.kind === "waiting")
              .map((card) => (
                <li key={card.repo}>
                  <Project repo={card.repo} />
                  <span className="connect-line">{connectionLine(card)}</span>
                  <button
                    type="button"
                    disabled={onOpenConnect === undefined}
                    onClick={() => {
                      onOpenConnect?.(card.repo);
                    }}
                  >
                    Open
                  </button>
                </li>
              ))}
          </ul>
        </section>
      )}

      <LatestRelease view={view} />

      {view.held.length > 0 && (
        <section aria-label="Held">
          <h3>
            Held (you said not now)
            <span className="asked-count">{String(view.held.length)}</span>
          </h3>
          <ul className="board-list">
            {view.held.map((e) => (
              <li key={e.id}>
                <Project repo={e.repo} />
                <span className="version">{e.version}</span>
                <button
                  type="button"
                  onClick={() => {
                    onRelease(e.id);
                  }}
                >
                  Release this now
                </button>
              </li>
            ))}
          </ul>
          <p className="calm">Release this now re-runs every check first.</p>
        </section>
      )}

      {list.length > 0 && (
        <section className="asked-group" aria-label="Unknown thread asked for a release">
          <h3>
            Unknown thread asked for a release
            <span className="asked-count">{String(live.length)}</span>
          </h3>
          <p className="calm">
            A thread asked for a release, but your office has not seen it before. Nothing is released unless
            you open the card and press Release.
          </p>
          <ul className="held-list">
            {list.map((item) =>
              "action" in item ? (
                <li key={item.row.id} className="held-row done" role="status">
                  {HELD_ANSWER[item.action]}
                </li>
              ) : (
                <HeldRow
                  key={item.id}
                  row={item}
                  onPress={
                    onAskedPress === undefined
                      ? undefined
                      : (action) => {
                          answer(item, action, list.indexOf(item));
                        }
                  }
                />
              ),
            )}
          </ul>
          {hidden > 0 && (
            <button
              type="button"
              className="more"
              onClick={() => {
                setShowAll(true);
              }}
            >
              {`Show ${String(hidden)} more`}
            </button>
          )}
          {view.askedDropped > 0 && (
            <p className="calm">
              {`${String(view.askedDropped)} older request${view.askedDropped === 1 ? " was" : "s were"} dropped to keep this list short. Their threads were told they were not accepted.`}
            </p>
          )}
        </section>
      )}

      {lines.length > 0 && (
        <section aria-label="History">
          <h3>History</h3>
          <ul className="board-list history">
            {lines.map((line) =>
              "request" in line ? (
                <li key={`q${String(line.request.at)}${line.request.repo}`} className="request-line">
                  <span className="when">{when(line.request.at)}</span>
                  <Project repo={line.request.repo} />
                  <span className="quiet">{requestLineWords(line.request, clock)}</span>
                </li>
              ) : (
                <li
                  key={`${line.release.repo}${line.release.version}${String(line.release.at)}${line.release.closed ?? ""}`}
                  className={line.release.closed === undefined ? undefined : "closed-line"}
                >
                  <span className="when">
                    {when(line.release.at)}
                    <small>{approvedBy(line.release)}</small>
                  </span>
                  <Project repo={line.release.repo} />
                  <HistoryText row={line.release} />
                  {openLink(line.release, view) !== undefined && (
                    <a href={openLink(line.release, view)} target="_blank" rel="noreferrer">
                      {`Open ↗`}
                    </a>
                  )}
                </li>
              ),
            )}
          </ul>
          {!showOlder && older.length > 0 && (
            <button
              type="button"
              className="more"
              onClick={() => {
                setShowOlder(true);
              }}
            >
              {`Show older (${String(older.length)})`}
            </button>
          )}
        </section>
      )}
    </section>
  );
}
