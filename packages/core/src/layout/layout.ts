/**
 * Where the office grows. Pure numbers, no 3D library: the scene, the map, the seat order and the people count
 * all read from here, so they cannot disagree, and nothing in it can run out of room.
 *
 * Units are the scene's (one unit is about a desk wide); north is decreasing z. The home office keeps its rooms
 * (x -14 to 14, z -11 to 11, see `view/places.ts`). Everything new is added at the far end of what exists:
 *
 *   hires block n   x 14+14n to 28+14n, z -11 to 11        (12 desks, three rows of four, facing north)
 *   avenue          x 10 to 14, going north from z -11
 *   street k        z -25-11k to -14-11k, 11 deep          (one street per role, in the order it was first needed)
 *   pod j of a street  x 14+7j to 21+7j, 7 wide            (4 desks)
 *
 * The one stored fact is the ordered `built` list of place ids. Positions are a pure function of that list, so
 * adding a place can only add; nothing built ever moves (the property test in `layout.test.ts` proves it).
 */

/** Shapes, not limits: a hires block holds 12 desks, a pod holds 4. */
export const BLOCK_SIZE = 12;
export const POD_SIZE = 4;

const HIRES_WEST = 14;
const BLOCK_WIDTH = 14;
const HALL_NORTH = -11;
const HALL_SOUTH = 11;
const AVENUE_WEST = 10;
const AVENUE_EAST = 14;
const STREET_FIRST_NORTH = -25;
const STREET_FIRST_SOUTH = -14;
const STREET_DEPTH = 11;
const POD_WIDTH = 7;
/** Desk columns from a block's west edge, and its three rows. */
const BLOCK_COLUMNS = [2.2, 5.4, 8.6, 11.8] as const;
const BLOCK_ROWS = [-7.5, -3, 1.5] as const;
/** A pod's four desks, from its centre: back row then front row. */
const POD_DESKS = [
  [-1.7, -0.9],
  [1.7, -0.9],
  [-1.7, 2.3],
  [1.7, 2.3],
] as const;
/** Turn of a person facing north (decreasing z), the way every new desk faces. */
const NORTH = Math.PI;

export interface Rect {
  readonly x0: number;
  readonly x1: number;
  readonly z0: number;
  readonly z1: number;
}

export interface SeatSpot {
  /** `<place id>:<index>`, never a bare number: a pod's desks come and go. */
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly facing: number;
}

export type PlaceKind = "hires" | "street" | "pod";

export interface BuiltPlace {
  /** `hires:<n>`, `street:<role>` or `pod:<role>:<n>`. */
  readonly id: string;
  readonly kind: PlaceKind;
  readonly role?: string;
  readonly rect: Rect;
  readonly seats: readonly SeatSpot[];
  /** A place owns its floor and its north and east walls; only the first of a row also owns its door. */
  readonly owns: { readonly floor: true; readonly north: true; readonly east: true; readonly door: boolean };
}

export interface Layout {
  readonly places: readonly BuiltPlace[];
  /** Roles with a street, in the order each was first needed. */
  readonly streets: readonly string[];
}

/** Who needs a seat built: hired teammates, and for each role the extras that did not fit its hot desks. */
export interface Demand {
  readonly hires: number;
  readonly podDesks: ReadonlyMap<string, number>;
}

const HIRES_ID = /^hires:(0|[1-9]\d*)$/;
const STREET_ID = /^street:([a-z0-9][a-z0-9-]*)$/;
const POD_ID = /^pod:([a-z0-9][a-z0-9-]*):(0|[1-9]\d*)$/;

const ceilDiv = (count: number, size: number): number => (count <= 0 ? 0 : Math.ceil(count / size));

/**
 * Pure: the built list after everyone is accounted for. A place is added the first time someone needs it and is
 * never removed ("kept once built"). A new street goes to the end of the list in the order it is first needed;
 * roles needing their first street at the same moment are ordered by name so every computer agrees.
 */
export function growBuilt(built: readonly string[], demand: Demand): string[] {
  const list = [...built];
  const has = new Set(list);
  const add = (id: string): void => {
    if (!has.has(id)) {
      has.add(id);
      list.push(id);
    }
  };
  for (let block = 0; block < ceilDiv(demand.hires, BLOCK_SIZE); block += 1) add(`hires:${String(block)}`);
  const roles = [...demand.podDesks.entries()]
    .filter(([, desks]) => desks > 0)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  for (const [role, desks] of roles) {
    add(`street:${role}`);
    for (let pod = 0; pod < ceilDiv(desks, POD_SIZE); pod += 1) add(`pod:${role}:${String(pod)}`);
  }
  return list;
}

function hiresBlock(index: number): BuiltPlace {
  const x0 = HIRES_WEST + BLOCK_WIDTH * index;
  const id = `hires:${String(index)}`;
  const seats = BLOCK_ROWS.flatMap((z, row) =>
    BLOCK_COLUMNS.map((column, col) => ({
      id: `${id}:${String(row * BLOCK_COLUMNS.length + col)}`,
      x: round(x0 + column),
      z,
      facing: NORTH,
    })),
  );
  return {
    id,
    kind: "hires",
    rect: { x0, x1: x0 + BLOCK_WIDTH, z0: HALL_NORTH, z1: HALL_SOUTH },
    seats,
    owns: { floor: true, north: true, east: true, door: index === 0 },
  };
}

const streetBand = (order: number): { z0: number; z1: number } => ({
  z0: STREET_FIRST_NORTH - STREET_DEPTH * order,
  z1: STREET_FIRST_SOUTH - STREET_DEPTH * order,
});

function street(role: string, order: number): BuiltPlace {
  return {
    id: `street:${role}`,
    kind: "street",
    role,
    rect: { x0: AVENUE_WEST, x1: AVENUE_EAST, ...streetBand(order) },
    seats: [],
    owns: { floor: true, north: true, east: true, door: true },
  };
}

function pod(role: string, index: number, order: number): BuiltPlace {
  const { z0, z1 } = streetBand(order);
  const x0 = HIRES_WEST + POD_WIDTH * index;
  const centre = { x: x0 + POD_WIDTH / 2, z: (z0 + z1) / 2 };
  const id = `pod:${role}:${String(index)}`;
  return {
    id,
    kind: "pod",
    role,
    rect: { x0, x1: x0 + POD_WIDTH, z0, z1 },
    seats: POD_DESKS.map(([dx, dz], i) => ({
      id: `${id}:${String(i)}`,
      x: round(centre.x + dx),
      z: round(centre.z + dz),
      facing: NORTH,
    })),
    owns: { floor: true, north: true, east: true, door: false },
  };
}

// Keeps 14 + 2.2 as 16.2, not 16.200000000000003, so layouts compare equal on every computer.
const round = (value: number): number => Math.round(value * 1000) / 1000;

/**
 * Pure: the places for an ordered built list. Ids it does not understand (an old note, a hand edit) are skipped,
 * and a pod without its street is skipped too, so nothing is drawn floating.
 */
export function layoutFor(built: readonly string[]): Layout {
  const streets: string[] = [];
  for (const id of built) {
    const role = STREET_ID.exec(id)?.[1];
    if (role !== undefined && !streets.includes(role)) streets.push(role);
  }
  const places: BuiltPlace[] = [];
  const seen = new Set<string>();
  for (const id of built) {
    if (seen.has(id)) continue;
    const found = placeFor(id, streets);
    if (found === undefined) continue;
    seen.add(id);
    places.push(found);
  }
  return { places, streets };
}

function placeFor(id: string, streets: readonly string[]): BuiltPlace | undefined {
  const block = HIRES_ID.exec(id)?.[1];
  if (block !== undefined) return hiresBlock(Number(block));
  const streetRole = STREET_ID.exec(id)?.[1];
  if (streetRole !== undefined) return street(streetRole, streets.indexOf(streetRole));
  const podMatch = POD_ID.exec(id);
  const role = podMatch?.[1];
  const index = podMatch?.[2];
  if (role === undefined || index === undefined || !streets.includes(role)) return undefined;
  return pod(role, Number(index), streets.indexOf(role));
}

/** The place a seat id belongs to (`pod:builder:2:3` is in `pod:builder:2`), or nothing for an id of another shape. */
export function placeIdOf(seatId: string): string | undefined {
  const cut = seatId.lastIndexOf(":");
  if (cut < 0) return undefined;
  const id = seatId.slice(0, cut);
  return HIRES_ID.test(id) || POD_ID.test(id) ? id : undefined;
}

/** One entry of the stored built list: the place and when it was first built. */
export interface BuiltEntry {
  readonly id: string;
  readonly stamp: number;
}

/**
 * Pure: joins the built lists of two computers. A place keeps the earlier stamp, and the list is ordered by stamp
 * (then by id), so both computers converge on one order, and a street keeps its position once built.
 */
export function mergeBuilt(...lists: readonly (readonly BuiltEntry[])[]): BuiltEntry[] {
  const earliest = new Map<string, number>();
  for (const entry of lists.flat()) {
    const known = earliest.get(entry.id);
    if (known === undefined || entry.stamp < known) earliest.set(entry.id, entry.stamp);
  }
  return [...earliest]
    .map(([id, stamp]) => ({ id, stamp }))
    .sort((a, b) => a.stamp - b.stamp || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
