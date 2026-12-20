import { useCallback, useLayoutEffect, useState, type RefObject } from "react";
import { columnSizes, DEFAULT_SHARE, shareFor, type ColumnSizes, type Turn } from "./left-column-sizes.ts";
import { clearSplit, readSplit, saveSplit } from "./split-storage.ts";

const px = (value: string) => Number.parseFloat(value) || 0;
const whole = (el: Element) => {
  const style = getComputedStyle(el);
  return el.getBoundingClientRect().height + px(style.marginTop) + px(style.marginBottom);
};

interface Measured {
  /** The height the parts and the handle share. */
  readonly column: number;
  /** The handle row's height: 16 on a computer, 44 on a phone (the page's `--handle-row`). */
  readonly handle: number;
  /** Chat's own measured smallest size, when it has one (use-strip-height.ts). */
  readonly openMin?: number;
}

const same = (a: Measured | undefined, b: Measured) =>
  a !== undefined && a.column === b.column && a.handle === b.handle && a.openMin === b.openMin;

export interface ColumnSplit {
  /** The heights the column's rules give right now; undefined until the page has measured itself (a test has none). */
  readonly sizes: ColumnSizes | undefined;
  /** Move the boundary so Threads is this tall; the share is what is remembered, once the move is final. */
  readonly move: (threads: number, final: boolean) => void;
  /** Back to 60 / 40, and forget the saved share. */
  readonly reset: () => void;
}

/**
 * Owns the split between Threads and the open lower part (resize-threads-chat-split). It measures the column, asks
 * `columnSizes` (the function the tests check) for the heights, and keeps the share: in state, and on this computer
 * so the next visit starts there. The share belongs to the column, not to Free or Chat, so folding or swapping them
 * never touches it, and rows or chat lines arriving cannot move it, because nothing here reads them.
 *
 * It measures after every render and again when the column's size changes (the window, the font size). Without
 * layout (a test) there is nothing to measure, and the page's CSS fallback stands.
 */
export function useColumnSplit(panel: RefObject<HTMLElement | null>, open: Turn): ColumnSplit {
  const [share, setShare] = useState(() => readSplit() ?? DEFAULT_SHARE);
  const [measured, setMeasured] = useState<Measured | undefined>(undefined);

  useLayoutEffect(() => {
    const column = panel.current?.parentElement;
    if (!column) return;
    const measure = () => {
      if (column.clientHeight === 0) return;
      const style = getComputedStyle(column);
      // Everything that is not one of the three parts or the handle is the summary line above them.
      const others = [...column.children].filter((child) => !child.matches("[data-part]"));
      const available =
        column.clientHeight -
        px(style.paddingTop) -
        px(style.paddingBottom) -
        others.reduce((sum, child) => sum + whole(child), 0);
      const strip = Number.parseFloat(
        column.querySelector<HTMLElement>("[data-part='chat']")?.style.getPropertyValue("--strip-min") ?? "",
      );
      const next: Measured = {
        column: available,
        handle: px(style.getPropertyValue("--handle-row")),
        ...(open === "chat" && Number.isFinite(strip) ? { openMin: Math.ceil(strip) } : {}),
      };
      setMeasured((before) => (same(before, next) ? before : next));
    };
    measure();
    // Test environments without layout have no ResizeObserver; there is nothing to measure there either.
    if (typeof ResizeObserver === "undefined") return;
    const watcher = new ResizeObserver(measure);
    watcher.observe(column);
    // Chat's measured minimum arrives as a style value after this runs, and changes with its width: watch for it.
    const chat = column.querySelector("[data-part='chat']");
    const changes = new MutationObserver(measure);
    if (chat) changes.observe(chat, { attributes: true, attributeFilter: ["style"] });
    return () => {
      watcher.disconnect();
      changes.disconnect();
    };
  });

  const sizes =
    measured === undefined
      ? undefined
      : columnSizes({
          column: measured.column,
          handle: measured.handle,
          open,
          share,
          ...(measured.openMin !== undefined ? { openMin: measured.openMin } : {}),
        });

  const move = useCallback(
    (threads: number, final: boolean) => {
      if (measured === undefined) return;
      const next = shareFor(threads, measured.column, measured.handle);
      setShare(next);
      if (final) saveSplit(next);
    },
    [measured],
  );
  const reset = useCallback(() => {
    setShare(DEFAULT_SHARE);
    clearSplit();
  }, []);

  return { sizes, move, reset };
}
