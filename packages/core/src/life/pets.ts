import { DOOR, pathBetween, pathLength, pointAlong, WALK_SPEED, type Point } from "./paths.ts";
import { stride } from "./space.ts";

/**
 * Pixel the dog and Mochi the cat. They nap, wander between a few cosy spots and sometimes follow you when you
 * walk. Their nap spots are chosen to be clear of every desk and the front door, so they never block anyone.
 */
export type PetKind = "dog" | "cat";

export type PetPlan =
  | { readonly kind: "nap"; readonly left: number }
  | {
      readonly kind: "walk";
      readonly route: readonly Point[];
      readonly walked: number;
      /** Personal space (see `space.ts`). */
      readonly waited?: number;
      readonly aside?: number;
    }
  /** Trotting after you for `left` more seconds. */
  | { readonly kind: "follow"; readonly left: number };

export interface PetLife {
  readonly id: "pixel" | "mochi";
  readonly name: string;
  readonly kind: PetKind;
  readonly at: Point;
  readonly plan: PetPlan;
}

/** Cosy spots, each at least 1.5 room units from every desk and the door (checked by a test). */
export const PET_SPOTS: readonly Point[] = [
  { x: 12.2, z: 9.2 }, // your corner office rug
  { x: -11.6, z: 1.8 }, // by the sofa
  { x: 0, z: -5 }, // café floor
  { x: 8.5, z: -8.4 }, // between the bean bags
  { x: -10.5, z: -9.2 }, // under the bookshelf
  { x: -6, z: 9.5 }, // the sunny spot by the front glass
  { x: 5, z: -0.5 }, // the middle of the room
];

/** What pets know about you: where you are, and whether you just set off on a walk. */
export interface CeoMove {
  readonly at: Point;
  readonly startedWalk: boolean;
}

const NAP = [60, 240] as const;
const FOLLOW = [20, 40] as const;
/** The chance that a pet follows you when you set off. */
const FOLLOW_CHANCE = 0.35;
/** Following pets trot a bit faster than walking, and stop this far from you. */
const TROT_SPEED = 2.2;
const FOLLOW_GAP = 1;

type Random = () => number;
const between = (random: Random, [low, high]: readonly [number, number]) => low + random() * (high - low);

export function startPets(): readonly PetLife[] {
  return [
    { id: "pixel", name: "Pixel", kind: "dog", at: PET_SPOTS.at(0) ?? DOOR, plan: { kind: "nap", left: 90 } },
    {
      id: "mochi",
      name: "Mochi",
      kind: "cat",
      at: PET_SPOTS.at(1) ?? DOOR,
      plan: { kind: "nap", left: 150 },
    },
  ];
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

function nearestSpot(at: Point): Point {
  return PET_SPOTS.reduce((best, spot) => (distance(at, spot) < distance(at, best) ? spot : best));
}

function wander(pet: PetLife, random: Random, wings: number): PetLife {
  const others = PET_SPOTS.filter((spot) => distance(spot, pet.at) > 0.1);
  const to = others.at(Math.floor(random() * others.length)) ?? nearestSpot(pet.at);
  return { ...pet, plan: { kind: "walk", route: pathBetween(pet.at, to, wings), walked: 0 } };
}

function stepPet(
  pet: PetLife,
  you: CeoMove,
  seconds: number,
  random: Random,
  wings: number,
  others: readonly Point[],
): PetLife {
  const { plan } = pet;
  switch (plan.kind) {
    case "nap": {
      const left = plan.left - seconds;
      return left > 0 ? { ...pet, plan: { kind: "nap", left } } : wander(pet, random, wings);
    }
    case "walk": {
      const moved = stride(pet.at, plan, WALK_SPEED * seconds, seconds, others, wings);
      if (moved.walking.walked < pathLength(moved.walking.route))
        return { ...pet, at: moved.at, plan: { kind: "walk", ...moved.walking } };
      return { ...pet, at: plan.route.at(-1) ?? pet.at, plan: { kind: "nap", left: between(random, NAP) } };
    }
    case "follow": {
      const left = plan.left - seconds;
      if (left <= 0) {
        return {
          ...pet,
          plan: { kind: "walk", route: pathBetween(pet.at, nearestSpot(pet.at), wings), walked: 0 },
        };
      }
      const route = pathBetween(pet.at, you.at, wings);
      const reach = Math.min(TROT_SPEED * seconds, Math.max(0, pathLength(route) - FOLLOW_GAP));
      return { ...pet, at: pointAlong(route, reach), plan: { kind: "follow", left } };
    }
  }
}

/** With reduced motion, pets sleep where they are (or where they were heading). */
function fallAsleep(pet: PetLife): PetLife {
  if (pet.plan.kind === "nap") return pet;
  const at = pet.plan.kind === "walk" ? (pet.plan.route.at(-1) ?? pet.at) : nearestSpot(pet.at);
  return { ...pet, at, plan: { kind: "nap", left: NAP[1] } };
}

/**
 * Pets one tick later. When you set off on a walk, one pet sometimes comes along. `calm` is reduced motion.
 * `people` are where the agents and you are: walking pets go around them, and around each other.
 */
export function stepPets(
  pets: readonly PetLife[],
  you: CeoMove,
  seconds: number,
  random: Random,
  wings: number,
  calm: boolean,
  people: readonly Point[] = [],
): readonly PetLife[] {
  if (calm) return pets.map(fallAsleep);
  const follower = you.startedWalk && random() < FOLLOW_CHANCE ? Math.floor(random() * pets.length) : -1;
  return pets.map((pet, i) =>
    i === follower
      ? { ...pet, plan: { kind: "follow", left: between(random, FOLLOW) } }
      : stepPet(pet, you, seconds, random, wings, [
          ...people,
          ...pets.filter((other) => other !== pet).map((o) => o.at),
        ]),
  );
}
