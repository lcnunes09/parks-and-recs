import type { BuiltPlace, Layout } from "@parks-and-recs/core";

/**
 * What the grown office is made of, as plain data (spec: bigger-office, tasks 4.2, 4.3 and 4.9). The scene turns
 * these into two merged meshes and a few floor signs, so a big office costs a handful of draw calls; this file
 * decides *what* stands and *where*, with no 3D library, so every rule below is a unit test.
 *
 * The one rule: **building only adds.** A piece is named after the place that owns it (`pod:builder:1`), is made
 * from that place alone, and so is drawn exactly the same whatever is built after it. The home office is never in
 * here: it keeps its own file (`Building.tsx`) and its rooms never move.
 *
 * Numbers follow the approved growth drawing (section 31 of the Team Area Threads design): hall blocks 14 wide,
 * a garden walk z -14 to -11, a 4-wide avenue going north, streets 11 deep, pods 7 wide.
 */
export type Vec3 = readonly [number, number, number];

export interface GrowthPart {
  readonly size: Vec3;
  readonly at: Vec3;
  readonly colour: string;
  /** See-through wall panel: drawn in the one translucent mesh. */
  readonly glass?: true;
  /** A painted floor or leaf wall, drawn on its own because it carries a texture. */
  readonly texture?: "floor" | "leaves";
}

export interface GrowthPiece {
  /** The owning place: `hires:0`, `pod:builder:1`, `avenue:builder`, `walk:0`, `ground:foot`. */
  readonly id: string;
  readonly parts: readonly GrowthPart[];
  /** Potted plants (x, z), drawn with the same `Plant` as the home office. */
  readonly plants?: readonly (readonly [number, number])[];
}

export interface GrowthSign {
  readonly id: string;
  readonly text: string;
  readonly colour: string;
  /** Flat on the floor: x, height, z. */
  readonly at: Vec3;
  readonly kind: "block" | "pod";
}

export interface GrowthParts {
  readonly pieces: readonly GrowthPiece[];
  readonly signs: readonly GrowthSign[];
  /** The first hires block stands: the home office's east wall opens a doorway onto it. */
  readonly hall: boolean;
}

/** The colour of a role's rail, door frame and sign (one palette: rugs and pods read the same). */
const ROLE_COLOURS: ReadonlyMap<string, string> = new Map([
  ["generalist", "#7c8c3a"],
  ["spec-writer", "#7a5aa6"],
  ["ux-designer", "#d1507a"],
  ["builder", "#3b7ea1"],
  ["reviewer", "#c27c1a"],
  ["qa-tester", "#4d5a8f"],
  ["release-keeper", "#a14b3a"],
  ["codex", "#3b3f4a"],
  ["inbox-manager", "#8d6e63"],
]);
export const HIRES_COLOUR = "#4f8f86";

/** A role the office has never heard of still gets one steady colour, taken from its id. */
export function roleColour(role: string): string {
  const known = ROLE_COLOURS.get(role);
  if (known !== undefined) return known;
  let hash = 0;
  for (const char of role) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const channel = (shift: number): string => (80 + ((hash >>> shift) % 100)).toString(16).padStart(2, "0");
  return `#${channel(0)}${channel(8)}${channel(16)}`;
}

const PLURALS: ReadonlyMap<string, string> = new Map([
  ["generalist", "Generalists"],
  ["spec-writer", "Spec writers"],
  ["ux-designer", "UX designers"],
  ["builder", "Builders"],
  ["reviewer", "Reviewers"],
  ["qa-tester", "QA testers"],
  ["release-keeper", "Release keepers"],
  ["codex", "Codex"],
  ["inbox-manager", "Inbox managers"],
]);

/** "Builders" for a pod sign; a new role is its id in words ("Brand new roles"). */
export function rolePlural(role: string): string {
  const known = PLURALS.get(role);
  if (known !== undefined) return known;
  const words = role.replace(/-/g, " ");
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}s`;
}

// ---- the shapes (scene units; north is decreasing z) --------------------------------------------------------

const HALL = { z0: -11, z1: 11, width: 14 } as const;
const WALK = { z0: -14, z1: -11 } as const;
const AVENUE = { x0: 10, x1: 14 } as const;
const WALL = 1;
const FLOOR_TOP = 0.16;
const GLASS = "#d8eef5";
const POST = "#c9ced2";
const STONE = "#e9e2d2";
const PAVING = "#d9d3c4";
const POD_RUG = "#fff6ea";

const part = (size: Vec3, at: Vec3, colour: string, extra: Partial<GrowthPart> = {}): GrowthPart => ({
  size,
  at,
  colour,
  ...extra,
});

/** A low glass wall along z (a run from x0 to x1), with a rail in `rail` and a post at each end. */
function glassAlongX(z: number, x0: number, x1: number, rail: string): GrowthPart[] {
  const length = x1 - x0;
  const x = (x0 + x1) / 2;
  const y = WALL / 2 + FLOOR_TOP;
  return [
    part([length, WALL, 0.05], [x, y, z], GLASS, { glass: true }),
    part([length, 0.06, 0.08], [x, WALL + FLOOR_TOP, z], rail),
    part([0.07, WALL, 0.07], [x0, y, z], POST),
    part([0.07, WALL, 0.07], [x1, y, z], POST),
  ];
}

/** The same, along x = const (a run from z0 to z1). */
function glassAlongZ(x: number, z0: number, z1: number, rail: string): GrowthPart[] {
  const length = z1 - z0;
  const z = (z0 + z1) / 2;
  const y = WALL / 2 + FLOOR_TOP;
  return [
    part([0.05, WALL, length], [x, y, z], GLASS, { glass: true }),
    part([0.08, 0.06, length], [x, WALL + FLOOR_TOP, z], rail),
    part([0.07, WALL, 0.07], [x, y, z0], POST),
    part([0.07, WALL, 0.07], [x, y, z1], POST),
  ];
}

const lamp = (x: number, z: number): GrowthPart[] => [
  part([0.14, 1.2, 0.14], [x, 0.7, z], "#4a4f55"),
  part([0.5, 0.16, 0.5], [x, 1.4, z], "#ffe9a8"),
];

// ---- the pieces ---------------------------------------------------------------------------------------------

function hiresBlock(place: BuiltPlace): { piece: GrowthPiece; sign: GrowthSign } {
  const { x0, x1 } = place.rect;
  const cx = (x0 + x1) / 2;
  const parts: GrowthPart[] = [
    part([HALL.width, 0.3, 22.6], [cx, -0.05, 0], STONE),
    part([HALL.width, 0.06, 22], [cx, 0.13, 0], "#e4cda9", { texture: "floor" }),
    // The back wall stays solid, as approved; a green wall stands in front of it.
    part([HALL.width, 3.2, 0.3], [cx, 1.6, HALL.z0], "#f1ece2"),
    part([HALL.width - 2, 2.9, 0.12], [cx, 1.6, HALL.z0 + 0.22], "#3f7a3f", { texture: "leaves" }),
    // A glass front, so nothing hides the desks behind it.
    ...glassAlongX(HALL.z1, x0, x1, POST),
    // An east wall with a doorway, so the next block opens without touching this one.
    ...glassAlongZ(x1, HALL.z0 + 0.4, -3.4, POST),
    ...glassAlongZ(x1, 3.4, HALL.z1, POST),
    // The block's rug.
    part([12, 0.03, 13.4], [cx, 0.18, -2.6], "#dcefeb"),
    part([12.6, 0.02, 14], [cx, 0.175, -2.6], HIRES_COLOUR),
  ];
  const id = place.id;
  return {
    piece: {
      id,
      parts,
      plants: [
        [x1 - 1.4, -10],
        [x0 + 0.9, 9.6],
        [x1 - 1, 9.6],
      ],
    },
    sign: {
      id: `${id}:sign`,
      text: `Hires ${String(Number(id.slice("hires:".length)) + 1)}`,
      colour: HIRES_COLOUR,
      at: [cx + 0.5, 0.22, 7.3],
      kind: "block",
    },
  };
}

/** The garden walk in front of one hires block: paving, a low hedge in front of the back wall, one lamp. */
function walk(place: BuiltPlace): GrowthPiece {
  const { x0, x1 } = place.rect;
  const z = (WALK.z0 + WALK.z1) / 2;
  return {
    id: `walk:${place.id.slice("hires:".length)}`,
    parts: [
      part([x1 - x0, 0.24, WALK.z1 - WALK.z0], [(x0 + x1) / 2, -0.02, z], PAVING),
      ...lamp(x0 + 4, -13.7),
      part([6.6, 0.5, 0.5], [x0 + 4.5, 0.4, -11.55], "#5a9e4c"),
      part([6.6, 0.5, 0.5], [x0 + 11.5, 0.4, -11.55], "#5a9e4c"),
    ],
  };
}

/** The corner where the walk meets the avenue; it stands as soon as there is a hall or a street. */
const FOOT: GrowthPiece = {
  id: "ground:foot",
  parts: [
    part(
      [AVENUE.x1 - AVENUE.x0, 0.24, WALK.z1 - WALK.z0],
      [(AVENUE.x0 + AVENUE.x1) / 2, -0.02, -12.5],
      PAVING,
    ),
  ],
};

/** One length of the avenue, at the street it serves: paving and a lamp post. */
function avenue(place: BuiltPlace): GrowthPiece {
  const { z0, z1 } = place.rect;
  return {
    id: `avenue:${place.role ?? ""}`,
    parts: [
      part(
        [AVENUE.x1 - AVENUE.x0, 0.24, z1 - z0],
        [(AVENUE.x0 + AVENUE.x1) / 2, -0.02, (z0 + z1) / 2],
        PAVING,
      ),
      part([0.12, 2.6, 0.12], [AVENUE.x0 + 0.4, 1.4, z0 + 5.5], "#4a4f55"),
      part([0.4, 0.3, 0.4], [AVENUE.x0 + 0.4, 2.8, z0 + 5.5], "#ffe9a8"),
    ],
  };
}

/** The pod's first desk row is what its door faces; `door` marks the pod nearest the avenue. */
function podPiece(place: BuiltPlace, index: number): { piece: GrowthPiece; sign: GrowthSign } {
  const { x0, x1, z0, z1 } = place.rect;
  const role = place.role ?? "";
  const colour = roleColour(role);
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const parts: GrowthPart[] = [
    part([x1 - x0, 0.3, z1 - z0], [cx, -0.05, cz], STONE),
    part([x1 - x0, 0.04, z1 - z0], [cx, 0.12, cz], "#efe1c4"),
    part([6.2, 0.04, 7], [cx, 0.17, cz + 0.5], colour),
    part([5.5, 0.04, 6.3], [cx, 0.182, cz + 0.5], POD_RUG),
    ...glassAlongX(z0, x0, x1, colour),
    ...glassAlongZ(x1, z0, z1, colour),
  ];
  if (index === 0) {
    // A doorway onto the avenue, framed in the role's colour.
    parts.push(
      ...glassAlongZ(x0, z0, cz - 1.8, colour),
      ...glassAlongZ(x0, cz + 1.8, z1, colour),
      part([0.16, 2.3, 0.16], [x0, 1.3, cz - 1.8], colour),
      part([0.16, 2.3, 0.16], [x0, 1.3, cz + 1.8], colour),
      part([0.2, 0.2, 3.8], [x0, 2.5, cz], colour),
    );
  }
  return {
    piece: { id: place.id, parts },
    sign: {
      id: `${place.id}:sign`,
      text: `${rolePlural(role)} ${String(index + 1)}`,
      colour,
      at: [cx, 0.215, z0 + 1.1],
      kind: "pod",
    },
  };
}

/**
 * Pure: everything that stands for a layout, in the order its places were built. A place that is not understood
 * is not drawn (the layout already skips it), and a layout with no places gives nothing at all.
 */
export function growthParts(layout: Layout): GrowthParts {
  const pieces: GrowthPiece[] = [];
  const signs: GrowthSign[] = [];
  const add = (piece: GrowthPiece): void => {
    if (!pieces.some((known) => known.id === piece.id)) pieces.push(piece);
  };
  let hall = false;
  for (const place of layout.places) {
    if (place.kind === "hires") {
      hall = true;
      add(FOOT);
      const block = hiresBlock(place);
      add(block.piece);
      add(walk(place));
      signs.push(block.sign);
    } else if (place.kind === "street") {
      add(FOOT);
      add(avenue(place));
    } else {
      const index = Number(place.id.slice(place.id.lastIndexOf(":") + 1));
      const pod = podPiece(place, index);
      add(pod.piece);
      signs.push(pod.sign);
    }
  }
  return { pieces, signs, hall };
}
