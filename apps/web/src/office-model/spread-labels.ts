/**
 * Keeps the room's name tags from sitting on top of each other (spec: polish-office-ux, "Name tags stay readable").
 *
 * The 3D room puts each agent's tag above their head, so two agents who stand close together draw their tags on
 * the same spot. This works on the tags as they appear on the screen (plain boxes, no 3D): it takes where each
 * tag would naturally sit and says how far down to nudge the ones that collide. It is a pure function so it can
 * be tested without a browser or a graphics card.
 */

/** One tag as drawn on the screen, in pixels, before any nudge. */
export interface LabelBox {
  readonly id: string;
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** A small gap left between tags that were pushed apart. */
const GAP = 2;

const overlaps = (a: { left: number; width: number }, b: LabelBox): boolean =>
  a.left < b.left + b.width && b.left < a.left + a.width;

/**
 * How many pixels each tag moves down (only the tags that must move are in the answer). Tags are placed from
 * the top of the screen down, so the same room always gives the same result whatever order the list is in; a
 * tag never moves more than `cap`, so it stays close to its own agent.
 */
export function spreadLabels(boxes: readonly LabelBox[], cap = 80): Map<string, number> {
  const order = [...boxes].sort((a, b) => a.top - b.top || a.left - b.left || a.id.localeCompare(b.id));
  const placed: { left: number; width: number; top: number; height: number }[] = [];
  const moves = new Map<string, number>();
  for (const box of order) {
    let top = box.top;
    // Sorted by natural top, so only a tag already placed can be in the way; push below the lowest one in it.
    for (const other of [...placed].sort((a, b) => a.top - b.top)) {
      if (
        overlaps(box, { ...other, id: "" }) &&
        top < other.top + other.height &&
        other.top < top + box.height
      ) {
        top = other.top + other.height + GAP;
      }
    }
    const dy = Math.min(top - box.top, cap);
    if (dy > 0) moves.set(box.id, dy);
    placed.push({ left: box.left, width: box.width, top: box.top + Math.max(dy, 0), height: box.height });
  }
  return moves;
}
