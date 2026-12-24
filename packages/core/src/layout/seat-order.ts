import { BLOCK_SIZE, POD_SIZE, type Demand } from "./layout.ts";

/**
 * Who sits where, in the fixed order from the spec (bigger-office, "A fixed order for who sits where"):
 *
 *  1. everyone keeps the seat they were given (a seat never moves to make room for someone else);
 *  2. a thread that needs the owner sits in the room for its role, and the least recent quiet teammate there
 *     moves on (they are seated again by the same rules below);
 *  3. regular teammates take their own desk, hires the first free hires desk, extras a free desk in their role's
 *     room and then a desk in one of their role's pods.
 *
 * Seat ids: `home:<0-7>`, `hires:<block>:<0-11>`, `pod:<role>:<pod>:<0-3>`. There is always a next desk, so nobody
 * is left without one. Pure, and the same people always give the same seats, whatever order they arrive in.
 */
export type SeatKind = "regular" | "hire" | "extra";

export interface SeatPerson {
  readonly id: string;
  readonly role: string;
  readonly kind: SeatKind;
  readonly needsYou: boolean;
  /** When they last did something; the least recent quiet person gives up a room desk. */
  readonly lastActive: number;
}

export interface SeatPlan {
  readonly seats: Map<string, string>;
  /** What must be built to hold these seats, for `growBuilt`. */
  readonly demand: Demand;
}

const HOME_DESKS = 8;
/** The home rooms and the two desks of each, by desk number. */
const ROOM_DESKS: ReadonlyMap<string, readonly number[]> = new Map([
  ["hot-desks", [0, 1]],
  ["planning", [2, 3]],
  ["build", [4, 5]],
  ["ship", [6, 7]],
]);
const ROLE_ROOM: ReadonlyMap<string, string> = new Map([
  ["generalist", "hot-desks"],
  ["inbox-manager", "hot-desks"],
  ["spec-writer", "planning"],
  ["ux-designer", "planning"],
  ["builder", "build"],
  ["reviewer", "build"],
  ["qa-tester", "ship"],
  ["release-keeper", "ship"],
]);
/** A regular teammate's own desk. */
const OWN_DESK: ReadonlyMap<string, number> = new Map([
  ["generalist", 0],
  ["inbox-manager", 1],
  ["spec-writer", 2],
  ["ux-designer", 3],
  ["builder", 4],
  ["reviewer", 5],
  ["qa-tester", 6],
  ["release-keeper", 7],
]);

export const homeSeat = (desk: number): string => `home:${String(desk)}`;
export const hiresSeat = (index: number): string =>
  `hires:${String(Math.floor(index / BLOCK_SIZE))}:${String(index % BLOCK_SIZE)}`;
export const podSeat = (role: string, index: number): string =>
  `pod:${role}:${String(Math.floor(index / POD_SIZE))}:${String(index % POD_SIZE)}`;

/** The home desks of the room a role works in; a role without a room (Codex, a new role) uses the hot desks. */
const roomOf = (role: string): readonly string[] =>
  (ROOM_DESKS.get(ROLE_ROOM.get(role) ?? "hot-desks") ?? []).map(homeSeat);

const byId = (a: SeatPerson, b: SeatPerson): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const byRecency = (a: SeatPerson, b: SeatPerson): number => a.lastActive - b.lastActive || byId(a, b);

/** Is this a seat the layout can hold for this person? A remembered seat of another shape is dropped. */
function validFor(person: SeatPerson, seat: string): boolean {
  if (/^home:[0-7]$/.test(seat)) return true;
  if (/^hires:(0|[1-9]\d*):([0-9]|1[01])$/.test(seat)) return person.kind !== "extra";
  const pod = /^pod:([a-z0-9][a-z0-9-]*):(0|[1-9]\d*):[0-3]$/.exec(seat);
  return pod !== null && pod[1] === person.role;
}

export function seatPeople(people: readonly SeatPerson[], remembered: ReadonlyMap<string, string>): SeatPlan {
  const seats = new Map<string, string>();
  const taken = new Map<string, string>();
  const seat = (person: SeatPerson, id: string): void => {
    seats.set(person.id, id);
    taken.set(id, person.id);
  };
  const sorted = [...people].sort(byId);
  const byPerson = new Map(sorted.map((person) => [person.id, person]));

  // 1. Everyone keeps what they were given.
  for (const person of sorted) {
    const kept = remembered.get(person.id);
    if (kept !== undefined && validFor(person, kept) && !taken.has(kept)) seat(person, kept);
  }

  // 1b. Regular teammates take their own desk before anyone else is placed, so a first run with no seat book
  // never gives a regular's desk to someone who arrived with the same role.
  for (const person of sorted) {
    const own = person.kind === "regular" && !seats.has(person.id) ? OWN_DESK.get(person.id) : undefined;
    if (own !== undefined && !taken.has(homeSeat(own))) seat(person, homeSeat(own));
  }

  // 2. A thread that needs the owner sits in its role's room; the least recent quiet person there moves on.
  const displaced: SeatPerson[] = [];
  const asking = sorted.filter((person) => person.needsYou);
  for (const person of asking) {
    const room = roomOf(person.role);
    if (room.some((id) => taken.get(id) === person.id)) continue;
    const free = room.find((id) => !taken.has(id));
    if (free !== undefined) {
      release(person);
      seat(person, free);
      continue;
    }
    const quiet = room
      .map((id) => byPerson.get(taken.get(id) ?? ""))
      .filter((other): other is SeatPerson => other !== undefined && !other.needsYou)
      .sort(byRecency)[0];
    if (quiet === undefined) continue;
    const desk = seats.get(quiet.id) ?? "";
    seats.delete(quiet.id);
    taken.delete(desk);
    displaced.push(quiet);
    release(person);
    seat(person, desk);
  }
  function release(person: SeatPerson): void {
    const old = seats.get(person.id);
    if (old === undefined) return;
    seats.delete(person.id);
    taken.delete(old);
  }

  // 3. Everyone still without a seat, regulars first, then hires, then extras; the displaced rank with extras.
  const rank = (person: SeatPerson): number =>
    displaced.includes(person) ? 2 : person.kind === "regular" ? 0 : person.kind === "hire" ? 1 : 2;
  const waiting = sorted
    .filter((person) => !seats.has(person.id))
    .sort((a, b) => rank(a) - rank(b) || byRecency(a, b));
  for (const person of waiting) {
    const own = person.kind === "regular" ? OWN_DESK.get(person.id) : undefined;
    const ownSeat = own === undefined ? undefined : homeSeat(own);
    if (ownSeat !== undefined && !taken.has(ownSeat)) {
      seat(person, ownSeat);
      continue;
    }
    if (person.kind === "hire" || (person.kind === "regular" && !displaced.includes(person))) {
      seat(person, firstFree(taken, hiresSeat));
      continue;
    }
    const room = roomOf(person.role).find((id) => !taken.has(id));
    seat(person, room ?? firstFree(taken, (index) => podSeat(person.role, index)));
  }
  return { seats, demand: demandOf(seats) };
}

function firstFree(taken: ReadonlyMap<string, string>, seatAt: (index: number) => string): string {
  for (let index = 0; ; index += 1) {
    const id = seatAt(index);
    if (!taken.has(id)) return id;
  }
}

/** The most that must be built: hires up to the highest desk used, pod desks up to the highest used for a role. */
function demandOf(seats: ReadonlyMap<string, string>): Demand {
  let hires = 0;
  const podDesks = new Map<string, number>();
  for (const id of seats.values()) {
    const hire = /^hires:(\d+):(\d+)$/.exec(id);
    if (hire !== null) hires = Math.max(hires, Number(hire[1]) * BLOCK_SIZE + Number(hire[2]) + 1);
    const pod = /^pod:([a-z0-9-]+):(\d+):(\d+)$/.exec(id);
    if (pod?.[1] !== undefined)
      podDesks.set(
        pod[1],
        Math.max(podDesks.get(pod[1]) ?? 0, Number(pod[2]) * POD_SIZE + Number(pod[3]) + 1),
      );
  }
  return { hires, podDesks };
}

/**
 * The old numbered desks, mapped once: 0 to 7 stay in the home office, 8 to 11 become the first hires row, and the
 * old wing desks (12 and up) take the next free hires desk in desk order. This is the only place that knows the
 * old numbering.
 */
export function migrateSeatBook(old: ReadonlyMap<string, number>): Map<string, string> {
  const migrated = new Map<string, string>();
  const used = new Set<number>();
  const valid = [...old].filter(([, desk]) => Number.isInteger(desk) && desk >= 0);
  for (const [id, desk] of valid) {
    if (desk < HOME_DESKS) migrated.set(id, homeSeat(desk));
    else if (desk < HOME_DESKS + POD_SIZE) {
      used.add(desk - HOME_DESKS);
      migrated.set(id, hiresSeat(desk - HOME_DESKS));
    }
  }
  // The first row is the old new-hires area, so wing desks start after it whether or not all four were used.
  let next = POD_SIZE;
  for (const [id] of valid.filter(([, d]) => d >= HOME_DESKS + POD_SIZE).sort((a, b) => a[1] - b[1])) {
    while (used.has(next)) next += 1;
    used.add(next);
    migrated.set(id, hiresSeat(next));
  }
  return migrated;
}
