import { useLayoutEffect, type RefObject } from "react";
import { columnSizes, type Turn } from "./left-column-sizes.ts";

/** Everything in the Threads panel that waits on you: the cap lets these show whole, however many there are. */
const WAITING = "[data-waiting]";

const px = (value: string) => Number.parseFloat(value) || 0;
const whole = (el: Element) => {
  const style = getComputedStyle(el);
  return el.getBoundingClientRect().height + px(style.marginTop) + px(style.marginBottom);
};

/**
 * Keeps `--threads-max` on the Threads panel equal to what the column's rules give it (fixed-height-left-column):
 * what its rows need, up to 45% of the column, or what the waiting rows need if that is more, down to the smallest
 * sizes of the parts below. CSS cannot know the waiting rows' height, so this measures it and asks `columnSizes`,
 * the same function the tests check. The page's CSS does the rest (the open part takes what is left).
 *
 * It runs after every render, because rows open and fold, and again when the column's size changes (the window, the
 * font size). Without layout (a test) there is nothing to measure and the CSS fallback of 45% stands.
 */
export function useThreadsCap(panel: RefObject<HTMLElement | null>, open: Turn): void {
  useLayoutEffect(() => {
    const el = panel.current;
    const column = el?.parentElement;
    const body = el?.querySelector(".threads-body");
    if (!el || !column || !body) return;
    const measure = () => {
      if (column.clientHeight === 0) return;
      const style = getComputedStyle(column);
      const others = [...column.children].filter((child) => !child.matches("[data-part]"));
      const available =
        column.clientHeight -
        px(style.paddingTop) -
        px(style.paddingBottom) -
        others.reduce((sum, child) => sum + whole(child), 0);
      // The panel's own heading, legend and padding are what is not its scrolling body.
      const chrome = el.offsetHeight - body.clientHeight;
      const top = body.getBoundingClientRect().top - body.scrollTop;
      const lastWaiting = [...body.querySelectorAll(WAITING)].at(-1);
      const waitingNeed =
        lastWaiting === undefined ? 0 : Math.ceil(lastWaiting.getBoundingClientRect().bottom - top + chrome);
      // Chat measures exactly what its header, filters and newest two messages need (use-strip-height.ts).
      const strip = Number.parseFloat(
        column.querySelector<HTMLElement>("[data-part='chat']")?.style.getPropertyValue("--strip-min") ?? "",
      );
      const sizes = columnSizes({
        ...(open === "chat" && Number.isFinite(strip) ? { openMin: Math.ceil(strip) } : {}),
        column: available,
        threadsNeed: Math.ceil(chrome + body.scrollHeight),
        waitingNeed,
        open,
      });
      const value = `${String(sizes.threads)}px`;
      if (el.style.getPropertyValue("--threads-max") !== value) el.style.setProperty("--threads-max", value);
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
}
