import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

const STEP = 16;
const BIG_STEP = 64;
/** Two taps this close in time (and place) are a double-tap. */
const DOUBLE_TAP_MS = 400;
const TAP_SLOP = 10;

export interface SplitHandleProps {
  /** Threads' height now, and the smallest and largest it may have, in pixels. */
  readonly threads: number;
  readonly min: number;
  readonly max: number;
  /** Threads' share of the room, 0 to 1: announced in percent. */
  readonly share: number;
  /** The shares the handle can reach in this window (the floors decide), announced as its value range. */
  readonly shareMin: number;
  readonly shareMax: number;
  /** The open lower part, named in the readout. */
  readonly lower: "Chat" | "Free";
  /** Which part is at its smallest, if either is. */
  readonly limit?: "threads" | "lower" | undefined;
  /** `final` is false while a drag is under way (nothing is saved yet) and true once the user has settled on it. */
  readonly onMove: (threads: number, final: boolean) => void;
  readonly onReset: () => void;
}

/** The words for the handle: the split, or the part that has reached its smallest size. Never colour alone. */
export function splitWords(share: number, lower: string, limit?: "threads" | "lower"): string {
  if (limit === "threads") return "Threads is at its smallest";
  if (limit === "lower") return `${lower} is at its smallest`;
  const threads = Math.round(share * 100);
  return `Threads ${String(threads)}% · ${lower} ${String(100 - threads)}%`;
}

/**
 * The handle on the lower edge of Threads (resize-threads-chat-split). One pointer code path covers mouse, pen and
 * touch; the keyboard moves it in steps; double-click, double-tap and Enter reset it. It only says where the user
 * wants the boundary: the column's sizes (and the floors) are decided by `columnSizes`, which the page asks.
 */
export function SplitHandle(props: SplitHandleProps) {
  const { threads, min, max, share, shareMin, shareMax, lower, limit, onMove, onReset } = props;
  const clamp = (px: number) => Math.min(max, Math.max(min, px));
  const drag = useRef<{ y: number; start: number; last: number } | undefined>(undefined);
  const lastTap = useRef<{ at: number; y: number } | undefined>(undefined);
  const [dragging, setDragging] = useState(false);
  const words = splitWords(share, lower, limit);

  const stop = () => {
    drag.current = undefined;
    setDragging(false);
  };

  // Escape during a drag puts the boundary back where it was when the drag began.
  useEffect(() => {
    if (!dragging) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape" || drag.current === undefined) return;
      onMove(drag.current.start, false);
      stop();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
    };
  }, [dragging, onMove]);

  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    drag.current = { y: event.clientY, start: threads, last: threads };
    setDragging(true);
    // The handle keeps the pointer until it lets go, even when the pointer leaves the thin row.
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // No such pointer (a synthetic event): the drag still works while the pointer stays over the handle.
    }
    if (event.pointerType !== "touch") event.preventDefault();
  };
  const moved = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current === undefined) return;
    drag.current.last = clamp(drag.current.start + event.clientY - drag.current.y);
    onMove(drag.current.last, false);
  };
  const up = (event: PointerEvent<HTMLDivElement>) => {
    const was = drag.current;
    stop();
    // The drag is over: now the share is worth remembering (and only if it actually moved).
    if (was !== undefined && was.last !== was.start) onMove(was.last, true);
    if (event.pointerType !== "touch" || was === undefined) return;
    // A tap that did not drag; two of them close together reset (touch has no double-click on this row).
    if (Math.abs(event.clientY - was.y) > TAP_SLOP) {
      lastTap.current = undefined;
      return;
    }
    const before = lastTap.current;
    if (
      before !== undefined &&
      Date.now() - before.at < DOUBLE_TAP_MS &&
      Math.abs(before.y - event.clientY) < TAP_SLOP
    ) {
      lastTap.current = undefined;
      onReset();
      return;
    }
    lastTap.current = { at: Date.now(), y: event.clientY };
  };
  const key = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? BIG_STEP : STEP;
    const next =
      event.key === "ArrowDown"
        ? clamp(threads + step)
        : event.key === "ArrowUp"
          ? clamp(threads - step)
          : event.key === "Home"
            ? min
            : event.key === "End"
              ? max
              : undefined;
    if (event.key === "Enter") {
      event.preventDefault();
      onReset();
    } else if (next !== undefined) {
      event.preventDefault();
      onMove(next, true);
    }
  };

  return (
    <div
      className={`split-handle${dragging ? " drag" : ""}${limit === undefined ? "" : " floor"}`}
      data-part="handle"
      role="separator"
      aria-orientation="horizontal"
      aria-label="Resize Threads and Chat"
      aria-valuemin={Math.round(shareMin * 100)}
      aria-valuemax={Math.round(shareMax * 100)}
      aria-valuenow={Math.round(share * 100)}
      aria-valuetext={
        limit === undefined
          ? `Threads ${String(Math.round(share * 100))}%, ${lower} ${String(100 - Math.round(share * 100))}%`
          : words
      }
      tabIndex={0}
      onPointerDown={down}
      onPointerMove={moved}
      onPointerUp={up}
      onPointerCancel={stop}
      onDoubleClick={onReset}
      onKeyDown={key}
    >
      <i className="split-grip" />
      <span className="split-readout">{words}</span>
    </div>
  );
}
