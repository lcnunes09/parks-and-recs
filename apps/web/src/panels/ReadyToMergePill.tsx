import { useEffect, useId, useRef, useState } from "react";
import {
  pillWords,
  pullRequestUrl,
  readWords,
  readyCount,
  SHOWN_AT_FIRST,
  type ReadyListEntry,
  type ReadyOwner,
} from "../office-model/index.ts";
import { NotReadIcon } from "./NotReadNote.tsx";

export interface ReadyToMergePillProps {
  readonly list: readonly ReadyListEntry[];
  readonly now: number;
  /** When the office last finished reading GitHub; the entries say "read N min ago" from it. */
  readonly checkedAt: number | undefined;
  readonly phone: boolean;
  /** The thread that owns each pull request, by "owner/repo#12": its title and the link that opens it. */
  readonly owners: ReadonlyMap<string, ReadyOwner>;
  /** Goes up by one for each new arrival; the pill pulses once for each step. */
  readonly pulse: number;
  /** Open pull requests whose checks were not read; they are never in the list, and say so only inside it. */
  readonly notRead?: number;
}

/** How long the one soft pulse lasts; the stylesheet's animation uses the same length. */
const PULSE_MS = 1200;

function Tick() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M2.5 6.5l2.5 2.5 4.5-5.5" />
    </svg>
  );
}

/**
 * A soft green pill in the top bar, "3 ready to merge", with a short list of those pull requests (spec:
 * ready-to-merge-pill). It is a result waiting, not a question: no orange, no sound, no live-region announcement,
 * and never part of Needs you, the lantern or the N key. Nothing is drawn when nothing is ready. The office only
 * reads GitHub, so every link opens a pull request there.
 */
export function ReadyToMergePill({
  list,
  now,
  checkedAt,
  phone,
  owners,
  pulse,
  notRead = 0,
}: ReadyToMergePillProps) {
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [pulsing, setPulsing] = useState(false);
  const seenPulse = useRef(pulse);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const listId = useId();

  useEffect(() => {
    if (pulse !== seenPulse.current) {
      seenPulse.current = pulse;
      setPulsing(true);
    }
  }, [pulse]);

  // The animation's end clears the class; this is the backstop for a browser that never fires it (reduced motion,
  // a hidden tab), so the next arrival can always pulse again.
  useEffect(() => {
    if (!pulsing) return;
    const timer = setTimeout(() => {
      setPulsing(false);
    }, PULSE_MS + 400);
    return () => {
      clearTimeout(timer);
    };
  }, [pulsing]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    const onPress = (event: Event) => {
      if (event.target instanceof Node && root.current?.contains(event.target) === true) return;
      setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPress);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPress);
    };
  }, [open]);

  if (list.length === 0) return null;
  const count = readyCount(list);
  const shown = showAll ? list : list.slice(0, SHOWN_AT_FIRST);
  const more = list.length - shown.length;

  return (
    <div className={phone ? "ready-pill-wrap phone" : "ready-pill-wrap"} ref={root}>
      <button
        ref={button}
        type="button"
        className={pulsing ? "ready-pill pulse" : "ready-pill"}
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => {
          setOpen((was) => !was);
        }}
        onAnimationEnd={() => {
          setPulsing(false);
        }}
      >
        <Tick />
        <span>{pillWords(count, phone)}</span>
      </button>
      {open && (
        <div className="ready-list" id={listId}>
          <h2>
            <Tick />
            <span>Ready to merge</span>
            <small>{count === 1 ? "1 pull request" : `${String(count)} pull requests`}</small>
          </h2>
          <ul>
            {shown.map((entry) => {
              const owner = owners.get(entry.key);
              const url = pullRequestUrl(entry.key);
              return (
                <li key={entry.key} className={entry.merged ? "merged" : undefined}>
                  <span className="ready-number">#{entry.number}</span>
                  <span className="ready-body">
                    {owner?.thread !== undefined ? (
                      <a
                        className="ready-title"
                        href={owner.thread}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {owner.title}
                      </a>
                    ) : (
                      <span className="ready-title">
                        {owner?.title ?? `Pull request ${String(entry.number)}`}
                      </span>
                    )}
                    <span className="ready-meta">
                      <span>{entry.repo}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{entry.merged ? "Merged" : readWords(checkedAt, now)}</span>
                    </span>
                    {url !== undefined && !entry.merged && (
                      <a className="ready-link" href={url} target="_blank" rel="noopener noreferrer">
                        Open on GitHub <span aria-hidden="true">↗</span>
                      </a>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
          {more > 0 && (
            <button
              type="button"
              className="ready-more"
              onClick={() => {
                setShowAll(true);
              }}
            >
              {`+${String(more)} more`}
            </button>
          )}
          {notRead > 0 && count > 0 && (
            <p className="ready-not-read">
              <NotReadIcon />
              <span>{`${String(notRead)} not read`}</span>
            </p>
          )}
          <p className="ready-limits">
            Shows only pull requests it has read from GitHub, refreshed every couple of minutes, so a new one
            can take a few minutes to appear.
          </p>
        </div>
      )}
    </div>
  );
}
