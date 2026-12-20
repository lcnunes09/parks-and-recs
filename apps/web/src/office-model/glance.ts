import { CEO_HOME, QUEUE_COUNTER, type CeoLife } from "@parks-and-recs/core";
import { facingAlong } from "./life/index.ts";

/** How far her head turns on its own (radians), the most a neck turns before the body has to. */
export const HEAD_LIMIT = 1.1;

/** The turn she is seated at: towards the corner (same as `ceoDrawn`). */
const DESK_FACING = (-3 * Math.PI) / 4;

const wrap = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));

/**
 * How she looks at the wall screen while glancing: at her desk she turns to face the counter (`facing`); with reduced
 * motion only her head turns (`head`, relative to her body). Anywhere else she is left alone.
 */
export function glanceAim(
  ceo: CeoLife,
  glancing: boolean,
  reducedMotion: boolean,
): { facing?: number; head?: number } {
  if (!glancing || ceo.plan.kind !== "stand" || ceo.plan.place !== "desk") return {};
  const toward = facingAlong(CEO_HOME, QUEUE_COUNTER.footprint);
  if (toward === undefined) return {};
  if (!reducedMotion) return { facing: toward };
  const head = wrap(toward - DESK_FACING);
  return { head: Math.max(-HEAD_LIMIT, Math.min(HEAD_LIMIT, head)) };
}
