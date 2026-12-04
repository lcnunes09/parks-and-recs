import type { TeamMember } from "./roster.ts";

/**
 * Desks are numbered slots. 0–7 are the starting areas, 8–11 the new-hires pod, then 8 more per wing.
 * The web app turns a slot into a place in the room; this file only decides who sits where.
 */
export const FIRST_HIRE_SEAT = 8;

/** The starting crew sit in their own areas: two hot desks, then Planning, Build and Ship. */
// A Map, not a plain object, so an id such as "constructor" can never match a built-in key.
const PREFERRED_SEAT: ReadonlyMap<string, number> = new Map([
  ["generalist", 0],
  ["inbox-manager", 1],
  ["spec-writer", 2],
  ["ux-designer", 3],
  ["builder", 4],
  ["reviewer", 5],
  ["qa-tester", 6],
  ["release-keeper", 7],
]);

const isSlot = (seat: number | undefined): seat is number => Number.isInteger(seat) && (seat ?? -1) >= 0;

/**
 * Pure: who sits where, given the roster's ids and the seats the office remembers.
 * 1. Anyone with a remembered desk keeps it (a desk never moves once given).
 * 2. Anyone new takes their preferred starting desk if it is free, otherwise the lowest free desk from 8 up.
 * Desks of agents no longer on the roster are simply not returned, so they are free for the next hire.
 */
export function assignSeats(
  teamIds: readonly string[],
  remembered: ReadonlyMap<string, number>,
): Map<string, number> {
  const seats = new Map<string, number>();
  const taken = new Set<number>();

  for (const id of teamIds) {
    const seat = remembered.get(id);
    if (isSlot(seat) && !taken.has(seat)) {
      seats.set(id, seat);
      taken.add(seat);
    }
  }

  let next = FIRST_HIRE_SEAT;
  for (const id of teamIds) {
    if (seats.has(id)) continue;
    const preferred = PREFERRED_SEAT.get(id);
    if (preferred !== undefined && !taken.has(preferred)) {
      seats.set(id, preferred);
      taken.add(preferred);
      continue;
    }
    while (taken.has(next)) next += 1;
    seats.set(id, next);
    taken.add(next);
  }
  return seats;
}

export type SeatedMember = TeamMember & { readonly seat: number };

/** Adds each agent's desk to the team list, and returns the seats the office should remember. */
export function seatTeam(
  team: readonly TeamMember[],
  remembered: ReadonlyMap<string, number>,
): { team: SeatedMember[]; seats: Map<string, number> } {
  const seats = assignSeats(
    team.map((member) => member.agentId),
    remembered,
  );
  // assignSeats returns a seat for every id it is given, so the fallback never happens.
  return {
    team: team.map((member) => ({ ...member, seat: seats.get(member.agentId) ?? FIRST_HIRE_SEAT })),
    seats,
  };
}
