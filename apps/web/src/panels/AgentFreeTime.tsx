import { useEffect, useRef, useState } from "react";
import {
  askedYou,
  dayTimeWords,
  saidWords,
  type DiaryRow,
  type FreeTimeView,
  type WantRow,
} from "../office-model/index.ts";

const NOT_IN_USE = "not in use";

export interface WantsRowsProps {
  readonly name: string;
  readonly wants: readonly WantRow[];
  /** What the office knows, so a want that was also put to the owner as a request says so. */
  readonly freeTime: FreeTimeView;
  readonly now: number;
  /** Free-time choices are switched off: everything stays readable and says so. */
  readonly off: boolean;
  readonly diaryOpen: boolean;
  readonly onToggleDiary: () => void;
}

/** The two rows after "Doing now": up to three open wants in the agent's words, and the link to its diary. */
export function WantsRows({ name, wants, freeTime, now, off, diaryOpen, onToggleDiary }: WantsRowsProps) {
  return (
    <>
      <dt>Wants</dt>
      <dd>
        {wants.length === 0 ? (
          <span className="quiet">Nothing on the list right now</span>
        ) : (
          <ul className="wants">
            {wants.map((want) => (
              <li key={`${want.text}-${String(want.at)}`}>
                {want.text}
                <span className="when">{saidWords(want.at, now, askedYou(freeTime, want))}</span>
              </li>
            ))}
          </ul>
        )}
        {off && <span className="quiet not-in-use">{NOT_IN_USE}</span>}
      </dd>
      <dt>Diary</dt>
      <dd>
        <button
          type="button"
          className="diary-link"
          aria-expanded={diaryOpen}
          aria-label={`${diaryOpen ? "Close" : "Open"} ${name}'s diary`}
          onClick={onToggleDiary}
        >
          {diaryOpen ? "Close diary" : "Open diary"}
        </button>
        {off && <span className="quiet not-in-use">{NOT_IN_USE}</span>}
      </dd>
    </>
  );
}

export interface DiaryPanelProps {
  readonly name: string;
  readonly rows: readonly DiaryRow[];
  readonly now: number;
  /** Free-time choices are off: the diary stays readable and says it is not in use. */
  readonly off?: boolean;
  /** Sends the confirmed clear. Left out, the diary can only be read. */
  readonly onClear?: (() => void) | undefined;
}

/**
 * One agent's diary, opened in place under the list by the "Open diary" link (which also closes it). "Clear diary"
 * sits below the rows and asks once, inside the card, in a calm amber box: orange is kept for what waits on you.
 */
export function DiaryPanel({ name, rows, now, off = false, onClear }: DiaryPanelProps) {
  const [asking, setAsking] = useState(false);
  const keep = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (asking) keep.current?.focus();
  }, [asking]);
  return (
    <section className="diary" aria-label={`${name}'s diary`}>
      <div className="diary-head">
        <b>{name}'s diary</b>
        {off && <span className="pill">{NOT_IN_USE}</span>}
      </div>
      {rows.length === 0 ? (
        <p className="quiet empty">Nothing here yet.</p>
      ) : (
        <ul>
          {rows.map((row, index) => (
            <li key={`${String(index)}-${row.label}-${String(row.lastAt)}`}>
              <span className="star" aria-label={row.favourite ? "Favourite" : undefined}>
                {row.favourite ? "★" : ""}
              </span>
              <span className="what">{row.label}</span>
              <time dateTime={new Date(row.lastAt).toISOString()}>{dayTimeWords(row.lastAt, now)}</time>
              <span className="n">{`${String(row.count)}×`}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="diary-foot">
        <button
          type="button"
          className="warn"
          disabled={rows.length === 0 || onClear === undefined}
          onClick={() => {
            setAsking(true);
          }}
        >
          Clear diary
        </button>
      </div>
      {asking && (
        <div
          className="diary-confirm calm"
          role="alertdialog"
          aria-label={`Clear ${name}'s diary?`}
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            event.stopPropagation();
            setAsking(false);
          }}
        >
          <p>
            <b>Clear {name}'s diary?</b> This empties the list of what {name} did and how often. It cannot be
            undone.
          </p>
          <div className="diary-confirm-buttons">
            <button
              type="button"
              ref={keep}
              onClick={() => {
                setAsking(false);
              }}
            >
              Keep it
            </button>
            <button
              type="button"
              className="warn"
              onClick={() => {
                setAsking(false);
                onClear?.();
              }}
            >
              Yes, clear it
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
