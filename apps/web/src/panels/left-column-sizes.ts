/**
 * How the fixed-height left column shares its height (fixed-height-left-column, resize-threads-chat-split). The
 * numbers live here once: the page measures what it needs, asks `columnSizes`, and the tests check the spec's numbers
 * against the same function, so the spec and the page cannot drift apart. Pure arithmetic, no browser needed.
 */

/** Which of Free and Chat is open. The other is one row, and both are never open or folded together. */
export type Turn = "free" | "chat";

/** Threads starts at this share of the room: 60 / 40 with the open lower part. */
export const DEFAULT_SHARE = 0.6;
/** The shares the split can ask for, as a fraction of the room. The floors decide what the window allows. */
export const SHARE_MIN = 0.1;
export const SHARE_MAX = 0.9;
/** Threads is never smaller than about one row. */
export const THREADS_MIN = 110;
/** The smallest an open part gets: Chat keeps its header, filters and two messages; Free its header and two rows. */
export const OPEN_MIN = { chat: 170, free: 100 } as const;
const openMin = (open: Turn): number => (open === "chat" ? OPEN_MIN.chat : OPEN_MIN.free);
/** A folded part is one row, tall enough to tap. */
export const FOLDED_ROW = 44;

export interface ColumnInput {
  /** The height the parts share, in pixels: the column without its summary line. */
  readonly column: number;
  readonly open: Turn;
  /** The share of the room Threads asks for (0 to 1). The floors may give it less or more. */
  readonly share: number;
  /** The handle row between Threads and the lower parts, in pixels (16, or 44 on a phone); 0 if there is none. */
  readonly handle?: number;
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
  /** The handle is shown whenever the column does not scroll; too short for both floors, the floors decide. */
  readonly handleVisible: boolean;
  /** The share of the room Threads really has after the floors (what the handle announces). */
  readonly share: number;
  /** Which part sits at its smallest size, if either does. */
  readonly limit?: "threads" | "lower";
  /** The smallest and largest height Threads may have in this window, in pixels. */
  readonly min: number;
  readonly max: number;
  /** The same two limits as shares of the room, for the handle's value range. */
  readonly shareMin: number;
  readonly shareMax: number;
}

/** The three heights, in pixels. When `scrolls` is false they add up to `column` exactly, with the handle row. */
export function columnSizes(input: ColumnInput): ColumnSizes {
  const { column, open } = input;
  const share = Math.min(SHARE_MAX, Math.max(SHARE_MIN, input.share));
  const handle = input.handle ?? 0;
  const floor = input.openMin ?? openMin(open);
  const room = column - FOLDED_ROW - handle;
  const scrolls = column < THREADS_MIN + floor + FOLDED_ROW + handle;
  const max = scrolls ? THREADS_MIN : room - floor;
  const threads = scrolls ? THREADS_MIN : Math.min(Math.max(Math.round(room * share), THREADS_MIN), max);
  const openHeight = scrolls ? floor : room - threads;
  // Within a pixel counts as at the limit: heights are measured in fractions and a share is rounded back to pixels.
  const limit = scrolls
    ? undefined
    : threads <= THREADS_MIN + 1
      ? "threads"
      : threads >= max - 1
        ? "lower"
        : undefined;
  const parts =
    open === "chat" ? { free: FOLDED_ROW, chat: openHeight } : { free: openHeight, chat: FOLDED_ROW };
  return {
    threads,
    ...parts,
    scrolls,
    handleVisible: !scrolls,
    share: scrolls || room <= 0 ? share : threads / room,
    ...(limit === undefined ? {} : { limit }),
    min: THREADS_MIN,
    max,
    shareMin: room > 0 ? THREADS_MIN / room : SHARE_MIN,
    shareMax: room > 0 ? max / room : SHARE_MAX,
  };
}

/** A Threads height in pixels as a share of the room (the share is what is remembered, so it survives a resize). */
export function shareFor(threads: number, column: number, handle = 0): number {
  const room = column - FOLDED_ROW - handle;
  return room > 0 ? threads / room : DEFAULT_SHARE;
}
