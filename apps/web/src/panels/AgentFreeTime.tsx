import { useEffect, useRef, useState } from "react";
import { agoWords } from "@parks-and-recs/core";
import type { DiaryRow, WantRow } from "../office-model/index.ts";

const NOT_IN_USE = "not in use";

export interface WantsRowsProps {
  readonly name: string;
  readonly wants: readonly WantRow[];
  readonly now: number;
  /** Free-time choices are switched off: everything stays readable and says so. */
  readonly off: boolean;
  readonly diaryOpen: boolean;
  readonly onToggleDiary: () => void;
}

/** The two rows after "Doing now": up to three open wants in the agent's words, and the link to its diary. */
export function WantsRows({ name, wants, now, off, diaryOpen, onToggleDiary }: WantsRowsProps) {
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
                <span className="when">{agoWords(want.at, now)}</span>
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
          className="link-pill"
          aria-expanded={diaryOpen}
          aria-label={`Open ${name}'s diary`}
          onClick={onToggleDiary}
        >
          Diary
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
  readonly onClose: () => void;
  /** Sends the confirmed clear. Left out, the diary can only be read. */
  readonly onClear?: (() => void) | undefined;
}

/** One agent's diary, opened in place under the list. "Clear diary" asks once, inside the card. */
export function DiaryPanel({ name, rows, now, onClose, onClear }: DiaryPanelProps) {
  const [asking, setAsking] = useState(false);
  const keep = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (asking) keep.current?.focus();
  }, [asking]);
  return (
    <section className="diary" aria-label={`${name}'s diary`}>
      <div className="diary-head">
        <b>Diary</b>
        <button
          type="button"
          disabled={rows.length === 0 || onClear === undefined}
          onClick={() => {
            setAsking(true);
          }}
        >
          Clear diary
        </button>
        <button type="button" aria-label="Close diary" onClick={onClose}>
          Close
        </button>
      </div>
      {asking && (
        <div
          className="diary-confirm"
          role="alertdialog"
          aria-label={`Clear ${name}'s diary?`}
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            event.stopPropagation();
            setAsking(false);
          }}
        >
          <p>
            Clear {name}'s diary? {name} forgets what it did and liked, and starts fresh. This cannot be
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
              <span className="n">{row.count === 1 ? "once" : `${String(row.count)} times`}</span>
              <time dateTime={new Date(row.lastAt).toISOString()}>{agoWords(row.lastAt, now)}</time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
