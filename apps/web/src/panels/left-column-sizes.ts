/**
 * How the fixed-height left column shares its height (fixed-height-left-column). The numbers live here once: the
 * page measures what it needs, asks `columnSizes`, and the tests check the spec's numbers against the same function,
 * so the spec and the page cannot drift apart. Pure arithmetic, no browser needed.
 */

/** Which of Free and Chat is open. The other is one row, and both are never open or folded together. */
export type Turn = "free" | "chat";

/** Threads takes what its rows need, up to this share of the column. */
export const THREADS_SHARE = 0.45;
/** Threads is never smaller than about one row. */
export const THREADS_MIN = 110;
/** The smallest an open part gets: Chat keeps its header, filters and two messages; Free its header and two rows. */
export const OPEN_MIN = { chat: 170, free: 100 } as const;
const openMin = (open: Turn): number => (open === "chat" ? OPEN_MIN.chat : OPEN_MIN.free);
/** A folded part is one row, tall enough to tap. */
export const FOLDED_ROW = 44;

export interface ColumnInput {
  /** The height the three parts share, in pixels: the column without its summary line. */
  readonly column: number;
  /** The height Threads would take to show every row, with no limit. */
  readonly threadsNeed: number;
  /** The height Threads needs to show every row that waits on you (down to the bottom of the last one); 0 if none. */
  readonly waitingNeed: number;
  readonly open: Turn;
  /**
   * The open part's own smallest size when the page has measured it (Chat measures exactly its header, filters and
   * newest two messages). Left out, the spec's number stands.
   */
  readonly openMin?: number;
}

export interface ColumnSizes {
  readonly threads: number;
  readonly free: number;
  readonly chat: number;
  /** True only when the window is too short for the smallest size of every part, and then the column itself scrolls. */
  readonly scrolls: boolean;
}

/** The three heights, in pixels. When `scrolls` is false they add up to `column` exactly. */
export function columnSizes(input: ColumnInput): ColumnSizes {
  const { column, threadsNeed, waitingNeed, open } = input;
  const floor = input.openMin ?? openMin(open);
  const floors = THREADS_MIN + floor + FOLDED_ROW;
  if (column < floors) {
    return place(THREADS_MIN, open, column, true, floor);
  }
  // At most the share, unless waiting rows need more: those are the ones that must not be hidden.
  const cap = Math.max(Math.round(column * THREADS_SHARE), waitingNeed);
  const wanted = Math.min(Math.max(threadsNeed, THREADS_MIN), cap);
  // Held back only by the open part's smallest size and the folded row.
  const threads = Math.min(wanted, column - floor - FOLDED_ROW);
  return place(threads, open, column, false, floor);
}

/** Threads gets `threads`, one part is a row, and the open part takes the rest (or its smallest size when short). */
function place(threads: number, open: Turn, column: number, scrolls: boolean, floor: number): ColumnSizes {
  const openHeight = scrolls ? floor : column - threads - FOLDED_ROW;
  return open === "chat"
    ? { threads, free: FOLDED_ROW, chat: openHeight, scrolls }
    : { threads, free: openHeight, chat: FOLDED_ROW, scrolls };
}
