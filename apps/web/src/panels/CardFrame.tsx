import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

/** How far a finger must travel down the header before the sheet closes; a shorter drag is only a touch. */
const SWIPE_CLOSE_PX = 60;

export interface CardFrameProps {
  /** Extra class names for the outer box (where it sits on the page), for example "agent-card". */
  readonly className?: string;
  /** The id of the heading, so the dialog and the scrolling body are named by it. */
  readonly titleId: string;
  /** The face or icon at the left of the header. */
  readonly portrait?: ReactNode;
  /** The name: the heading's text. */
  readonly title: ReactNode;
  /** The role in smaller text under the name. */
  readonly role?: string | undefined;
  /** The status dot and its short word. */
  readonly status?: ReactNode;
  /** What a screen reader calls the close button. */
  readonly closeLabel: string;
  /** Changes when another subject is shown (another teammate): the body goes back to the top. */
  readonly resetKey: string;
  readonly onClose: () => void;
  /** An optional pinned footer, for example the Hire button. */
  readonly footer?: ReactNode;
  readonly children: ReactNode;
  /** Gets the close button, so a card can put the keyboard on it when it opens. */
  readonly closeRef?: React.Ref<HTMLButtonElement>;
}

/** What the scroller is doing: moved away from the top, and whether more is still below. */
function useScrollState(body: React.RefObject<HTMLDivElement | null>) {
  const [state, setState] = useState({ scrolled: false, moreBelow: false });
  const read = useCallback(() => {
    const el = body.current;
    if (el === null) return;
    const next = {
      scrolled: el.scrollTop > 0,
      // A pixel of slack, because scroll positions are fractions on some screens.
      moreBelow: el.scrollTop + el.clientHeight < el.scrollHeight - 1,
    };
    setState((was) => (was.scrolled === next.scrolled && was.moreBelow === next.moreBelow ? was : next));
  }, [body]);
  useLayoutEffect(() => {
    read();
    const el = body.current;
    if (el === null) return;
    // Content that grows or a window that shrinks changes whether more is below.
    const watcher = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(read);
    const watchChildren = () => {
      watcher?.disconnect();
      watcher?.observe(el);
      for (const child of Array.from(el.children)) watcher?.observe(child);
      read();
    };
    watchChildren();
    // Sections added or removed later (a feature name, a tokens block) are watched too.
    const changes = typeof MutationObserver === "undefined" ? undefined : new MutationObserver(watchChildren);
    changes?.observe(el, { childList: true });
    return () => {
      watcher?.disconnect();
      changes?.disconnect();
    };
  }, [body, read]);
  return { ...state, read };
}

/**
 * The one frame every card shares (spec: agent-card-header): a header that stays in view, a body that is the only
 * thing that scrolls, and an optional footer that stays at the bottom. Cards pass their content in and never style
 * their own height or scrolling, so the rule lives in one place and cannot drift from card to card. How tall it may
 * be (the window minus the top bar) is a CSS rule on `.card-frame`, not a measurement.
 */
export function CardFrame({
  className = "",
  titleId,
  portrait,
  title,
  role,
  status,
  closeLabel,
  resetKey,
  onClose,
  footer,
  children,
  closeRef,
}: CardFrameProps) {
  const body = useRef<HTMLDivElement>(null);
  const { scrolled, moreBelow, read } = useScrollState(body);
  const touchStart = useRef<number | undefined>(undefined);

  // Another teammate's card starts at the top, so the new name and its first lines are what you see.
  useEffect(() => {
    if (body.current !== null) body.current.scrollTop = 0;
    read();
  }, [resetKey, read]);

  return (
    <div
      className={`card-frame ${className}`.trim()}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
    >
      <div
        className={scrolled ? "card-head scrolled" : "card-head"}
        onTouchStart={(event) => {
          touchStart.current = event.touches[0]?.clientY;
        }}
        onTouchEnd={(event) => {
          const from = touchStart.current;
          const to = event.changedTouches[0]?.clientY;
          touchStart.current = undefined;
          // A swipe down on the grabber or header closes the phone's sheet.
          if (from !== undefined && to !== undefined && to - from >= SWIPE_CLOSE_PX) onClose();
        }}
      >
        <span className="card-grabber" aria-hidden="true" />
        <div className="card-head-row">
          {portrait}
          <div className="card-who">
            <h2 id={titleId}>{title}</h2>
            {role !== undefined && <span className="card-role">{role}</span>}
            {status !== undefined && <span className="card-status">{status}</span>}
          </div>
          <button ref={closeRef} type="button" className="close" aria-label={closeLabel} onClick={onClose}>
            ×
          </button>
        </div>
      </div>
      <div className="card-body-wrap">
        <div
          ref={body}
          className="card-body"
          onScroll={read}
          // Reachable by keyboard only when there is something to scroll to, so arrow keys work without a tab stop
          // on a card that fits.
          {...(scrolled || moreBelow ? { tabIndex: 0, role: "region", "aria-labelledby": titleId } : {})}
        >
          {children}
        </div>
        {moreBelow && <div className="card-fade" aria-hidden="true" />}
      </div>
      {footer !== undefined && <div className="card-foot">{footer}</div>}
    </div>
  );
}
