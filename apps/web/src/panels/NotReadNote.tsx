import { unreadWords, type PullRequestUnreadReason } from "@parks-and-recs/core";
import { useEffect, useId, useRef, useState } from "react";

/** A dotted circle with a dash: "the office has no reading". Never a tick, cross or clock, so it is no result. */
export function NotReadIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="6" cy="6" r="4.4" strokeWidth="1.3" strokeDasharray="1.6 1.6" />
      <path d="M4.2 6h3.6" strokeWidth="1.4" />
    </svg>
  );
}

/**
 * "Checks not read" (say-when-pr-checks-unread): plain muted text with a dotted icon, in the place a status chip
 * would be. It is a button named with its reason. The reason (one of four fixed sentences) opens on hover and
 * keyboard focus, and on a tap on a phone; a tap elsewhere or Escape closes it. The bubble floats over the next row,
 * so no height changes. It is never in a live region, never animates and never counts as something to answer.
 */
export function NotReadNote({ reason }: { readonly reason: PullRequestUnreadReason }) {
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [pinned, setPinned] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  const bubbleId = useId();
  const open = hover || focus || pinned;
  const words = unreadWords(reason);

  useEffect(() => {
    if (!open) return;
    const closeAll = () => {
      setHover(false);
      setFocus(false);
      setPinned(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeAll();
    };
    const onPress = (event: Event) => {
      if (event.target instanceof Node && root.current?.contains(event.target) === true) return;
      closeAll();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPress);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPress);
    };
  }, [open]);

  return (
    <span className="pr-unread-wrap" ref={root}>
      <button
        type="button"
        className="pr-unread"
        aria-label={`Checks not read: ${words}`}
        {...(open ? { "aria-describedby": bubbleId } : {})}
        onMouseEnter={() => {
          setHover(true);
        }}
        onMouseLeave={() => {
          setHover(false);
        }}
        onFocus={() => {
          setFocus(true);
        }}
        onBlur={() => {
          setFocus(false);
        }}
        onClick={() => {
          setPinned((was) => !was);
        }}
      >
        <NotReadIcon />
        Checks not read
      </button>
      {open && (
        <span className="pr-unread-bubble" role="tooltip" id={bubbleId}>
          {words}
        </span>
      )}
    </span>
  );
}
