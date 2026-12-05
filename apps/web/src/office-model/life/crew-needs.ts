import { decay, fill, FULL, NEED_IDS, type Needs } from "./needs.ts";

/**
 * Needs for the Cloud crew. They never leave their patio desk for the café or the sofa, so their needs follow
 * their work alone: work uses needs up (the same rates as the team, see `needs.ts`), and a quiet spell at the
 * desk lets them all come back slowly, like a stretch and a sip of water. Pure numbers, 0 tokens.
 */
export interface CrewMember {
  readonly agentId: string;
  /** Working right now (thinking, using tools): needs go down. Otherwise they rest at the desk. */
  readonly busy: boolean;
}

/** Resting at the desk fills each need at a quarter of a proper break's speed. */
const DESK_REST_RATE = 0.25;

/** Each member's needs after `seconds`. Members not in `crew` (they left) are dropped. */
export function stepCrewNeeds(
  before: ReadonlyMap<string, Needs>,
  crew: readonly CrewMember[],
  seconds: number,
): Map<string, Needs> {
  return new Map(
    crew.map(({ agentId, busy }) => {
      const needs = before.get(agentId) ?? FULL;
      const next = busy
        ? decay(needs, seconds, true)
        : NEED_IDS.reduce((rested, need) => fill(rested, need, seconds, DESK_REST_RATE), needs);
      return [agentId, next];
    }),
  );
}
