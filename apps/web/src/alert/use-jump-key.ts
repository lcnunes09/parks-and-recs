import { useEffect } from "react";
import { nextToShow } from "../office-model/index.ts";

/** Where a typed N is a letter, not a jump: text boxes, lists to pick from, and anything editable. */
export function isTypingIn(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

/**
 * N jumps to the next waiting agent (spec: needs-you-alert): opens its card, as "Show me" does. Ignored while you
 * type, with Ctrl, Alt or Command (so browser and screen-reader shortcuts keep working), when held down, when
 * nobody waits, and when you switched the key off (which also meets WCAG 2.1.4, character key shortcuts).
 */
export function useJumpKey(
  agents: readonly string[],
  selected: string | undefined,
  select: (agentId: string) => void,
  enabled: boolean,
): void {
  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "n" || event.repeat) return;
      if (event.ctrlKey || event.altKey || event.metaKey || isTypingIn(event.target)) return;
      const next = nextToShow(agents, selected);
      if (next !== undefined) select(next);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [agents, selected, select, enabled]);
}
