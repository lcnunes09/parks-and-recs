import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

/** How close to the bottom (in pixels) still counts as "at the bottom", so a line's half-height does not matter. */
const NEAR_BOTTOM_PX = 30;

const atBottom = (el: HTMLElement): boolean =>
  el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;

export interface FollowNewest {
  /** Lines that arrived while you were reading further up. 0 when you are at the bottom. */
  readonly unread: number;
  /** Takes you to the newest line and clears the count. */
  readonly jump: () => void;
}

/**
 * Keeps a scrolling log on its newest line (tidy-office-panels), the way chat apps do:
 * - at the bottom, each new line scrolls into view;
 * - scrolled up to read, the log stays where you are and counts the lines that arrived since;
 * - scrolling back down, or `jump()`, clears the count.
 *
 * `lines` is the full list (new lines are appended, the oldest may drop off the front); `view` changes (a filter)
 * take you to the bottom. The hook only reads and sets the scroll position, so it works on any scrolling element.
 */
export function useFollowNewest(
  ref: RefObject<HTMLElement | null>,
  lines: readonly unknown[],
  view: unknown,
): FollowNewest {
  const [unread, setUnread] = useState(0);
  // Whether you were at the bottom just before this render, and the newest line you had then.
  const wasAtBottom = useRef(true);
  const newest = useRef<unknown>(lines.at(-1));

  // Where you are is read from the log itself on every render, before React changes it. The scroll event alone is
  // not enough: browsers deliver it with the next painted frame, and on a busy or hidden page new lines can
  // arrive first, which would drag a reader who just scrolled up back down.
  const box = ref.current;
  if (box !== null) wasAtBottom.current = atBottom(box);

  // The scroll listener keeps it current between renders and clears the count when you reach the bottom.
  useEffect(() => {
    const el = ref.current;
    if (el === null) return;
    const onScroll = () => {
      wasAtBottom.current = atBottom(el);
      if (wasAtBottom.current) setUnread(0);
    };
    el.addEventListener("scroll", onScroll);
    return () => {
      el.removeEventListener("scroll", onScroll);
    };
  }, [ref]);

  // After new lines render: follow them, or count them.
  useLayoutEffect(() => {
    const el = ref.current;
    const before = newest.current;
    newest.current = lines.at(-1);
    if (el === null || before === lines.at(-1)) return;
    if (wasAtBottom.current) {
      el.scrollTop = el.scrollHeight;
      return;
    }
    const seen = before === undefined ? -1 : lines.lastIndexOf(before);
    const added = seen === -1 ? lines.length : lines.length - 1 - seen;
    setUnread((count) => count + added);
  }, [ref, lines]);

  const jump = useCallback(() => {
    const el = ref.current;
    if (el !== null) el.scrollTop = el.scrollHeight;
    wasAtBottom.current = true;
    setUnread(0);
  }, [ref]);

  // A new filter is a new view: start at its newest line.
  useLayoutEffect(() => {
    jump();
  }, [view, jump]);

  return { unread, jump };
}
