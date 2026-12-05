/**
 * Where the camera looks while it glides to a new spot. Kept apart from the 3D code so it can be tested
 * without a canvas: the scene asks "where should I look now?" on every frame and this answers.
 */
export interface FloorPoint {
  readonly x: number;
  readonly z: number;
}

/** How long a glide takes. Short enough to feel instant, long enough that you see where you went. */
export const GLIDE_MS = 600;

/**
 * The point to look at `elapsed` ms into a glide from `from` to `to`. Eases out (fast start, gentle stop),
 * like most camera moves in games. With `snap` (reduced motion) it is already there.
 */
export function glide(
  from: FloorPoint,
  to: FloorPoint,
  elapsed: number,
  { snap = false }: { readonly snap?: boolean } = {},
): FloorPoint {
  if (snap || elapsed >= GLIDE_MS) return to;
  const t = Math.max(0, elapsed) / GLIDE_MS;
  const eased = 1 - (1 - t) ** 3;
  return { x: from.x + (to.x - from.x) * eased, z: from.z + (to.z - from.z) * eased };
}
