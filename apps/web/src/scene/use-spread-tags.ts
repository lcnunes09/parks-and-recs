import { useEffect, type RefObject } from "react";
import { spreadLabels, type LabelBox } from "../office-model/index.ts";

/** How often the room checks whether tags have drifted onto each other (walking agents move them). */
const CHECK_EVERY_MS = 250;

/**
 * Keeps the room's name tags apart (spec: polish-office-ux). The tags are HTML drawn over the 3D room, so we
 * measure where each one really is on the screen, ask `spreadLabels` which ones collide, and nudge those down
 * with the CSS `translate` property (which does not disturb the 3D library's own `transform`). The nudge we
 * applied last time is taken off before measuring, so a tag that no longer collides drifts back to its agent.
 */
export function useSpreadTags(room: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const root = room.current;
    if (root === null) return;
    const applied = new Map<HTMLElement, number>();
    const check = () => {
      const tags = [...root.querySelectorAll<HTMLElement>(".tag[data-agent]")];
      const boxes: LabelBox[] = tags.map((tag) => {
        const rect = tag.getBoundingClientRect();
        return {
          id: tag.dataset.agent ?? "",
          left: rect.left,
          top: rect.top - (applied.get(tag) ?? 0),
          width: rect.width,
          height: rect.height,
        };
      });
      const moves = spreadLabels(boxes);
      for (const tag of tags) {
        const dy = Math.round(moves.get(tag.dataset.agent ?? "") ?? 0);
        if ((applied.get(tag) ?? 0) === dy) continue;
        tag.style.translate = dy > 0 ? `0px ${String(dy)}px` : "";
        applied.set(tag, dy);
      }
    };
    const timer = setInterval(check, CHECK_EVERY_MS);
    return () => {
      clearInterval(timer);
    };
  }, [room]);
}
