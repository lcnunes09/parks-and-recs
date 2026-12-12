import { useLayoutEffect, type RefObject } from "react";

/**
 * The height a squeezed Chat needs to show its header row and exactly its newest two messages, in pixels, or
 * `undefined` when there are fewer than two messages to measure. Pure arithmetic on measured boxes so it can be
 * tested without a browser: `chrome` is the border and padding around the content plus the header row's own
 * margins, `head` its height, and `first`/`last` the top of the second-newest and the bottom of the newest message.
 */
export function stripHeight(parts: {
  readonly chrome: number;
  readonly head: number;
  readonly first: number;
  readonly last: number;
}): number {
  return Math.ceil(parts.chrome + parts.head + (parts.last - parts.first));
}

const px = (value: string) => Number.parseFloat(value) || 0;

/**
 * Keeps `--strip-min` on the Chat section equal to what its header row and newest two messages need, so when the
 * Threads panel squeezes Chat to its minimum, no third message peeks in under the header (slim-chat-lines).
 * Messages change height with the column's width, so the section's size is watched too.
 */
export function useStripHeight(section: RefObject<HTMLElement | null>, dependsOn: unknown): void {
  useLayoutEffect(() => {
    const el = section.current;
    if (el === null) return;
    const measure = () => {
      const head = el.querySelector(".chat-head");
      const messages = el.querySelectorAll("li.msg");
      if (head === null || messages.length < 2) {
        el.style.removeProperty("--strip-min");
        return;
      }
      const own = getComputedStyle(el);
      const headStyle = getComputedStyle(head);
      const first = messages[messages.length - 2]?.getBoundingClientRect();
      const last = messages[messages.length - 1]?.getBoundingClientRect();
      if (first === undefined || last === undefined) return;
      const chrome =
        px(own.borderTopWidth) +
        px(own.paddingTop) +
        px(own.paddingBottom) +
        px(own.borderBottomWidth) +
        px(headStyle.marginTop) +
        px(headStyle.marginBottom);
      const value = `${String(stripHeight({ chrome, head: head.getBoundingClientRect().height, first: first.top, last: last.bottom }))}px`;
      if (el.style.getPropertyValue("--strip-min") === value) return;
      // A section reading the newest line keeps reading it when its minimum changes (the follow hook only reacts to
      // new lines and scrolling, not to a resize).
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
      el.style.setProperty("--strip-min", value);
      if (atBottom) el.scrollTop = el.scrollHeight;
    };
    measure();
    // Test environments without layout have no ResizeObserver; there is nothing to measure there either.
    if (typeof ResizeObserver === "undefined") return;
    const watcher = new ResizeObserver(measure);
    watcher.observe(el);
    return () => {
      watcher.disconnect();
    };
  }, [section, dependsOn]);
}
