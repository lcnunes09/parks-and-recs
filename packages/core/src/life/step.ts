import { STATUS, type AgentView, type StatusGroup } from "../view/status.ts";
import { placeForSeat } from "../view/places.ts";
import { FREE_TIME } from "../free-time/config.ts";
import { chooseSpot, followsWish } from "./choose.ts";
import { lunchRush } from "./day.ts";
import { decay, fill, FULL, type Needs } from "./needs.ts";
import { DOOR, pathBetween, pathLength, WALK_SPEED, type Point } from "./paths.ts";
import { stride } from "./space.ts";
import { hasRoom, SPOTS, spotById, type PlaceId, type Spot, type SpotId } from "./spots.ts";

/**
 * Office life's one moving part: `step(world, rows, seconds, random)` returns the world `seconds` later. It is
 * a pure reducer (same inputs, same output, no clock or timers inside), so every spec scenario is a short test
 * and the page only has to call it once a second. It reads status rows but never changes them: status, the
 * Needs you tray and the Board never wait for life.
 */

/** What life needs to know about one agent: who, where its desk is, and its status group. */
export interface LifeRow {
  readonly id: string;
  readonly desk: Point;
  readonly group: StatusGroup;
}

export function toLifeRow(view: Pick<AgentView, "agentId" | "state">, seat: number): LifeRow {
  const place = placeForSeat(seat);
  return { id: view.agentId, desk: { x: place.x, z: place.z }, group: STATUS[view.state].group };
}

export type Target =
  | { readonly place: "desk" }
  | { readonly place: "door" }
  | { readonly place: SpotId; readonly seat: number }
  /** Free-time choices: an activity the office has no place for, done standing, with its words in a bubble. */
  | { readonly place: "doing"; readonly bubble: string };

export type Plan =
  /** At the desk. `rest` counts down the free time before getting up; undefined while busy. */
  | { readonly kind: "desk"; readonly rest: number | undefined }
  | {
      readonly kind: "walk";
      readonly target: Target;
      readonly route: readonly Point[];
      readonly walked: number;
      /** Personal space (see `space.ts`): seconds spent waiting, and the length of a step aside. */
      readonly waited?: number;
      readonly aside?: number;
    }
  /** At a spot. `left` counts down the stay; `playing` is only for ping-pong with a partner. */
  | {
      readonly kind: "spot";
      readonly spot: SpotId;
      readonly seat: number;
      readonly left: number;
      readonly playing: boolean;
    }
  /** Free-time choices: doing something of its own on the floor. `left` counts down the stay. */
  | { readonly kind: "doing"; readonly left: number; readonly bubble: string }
  /** Off shift: not in the room. */
  | { readonly kind: "away" };

/**
 * What free-time choices offered an agent for its next break (see `local-free-time-choices`): a place the office
 * has, a free spot on the floor, or the side of a free teammate. Used once, at the next break, or let go.
 */
export type Wish =
  | { readonly kind: "spot"; readonly spot: SpotId }
  | { readonly kind: "floor"; readonly at: Point; readonly bubble: string }
  | { readonly kind: "teammate"; readonly teammate: string; readonly bubble: string };

export const FOODS = ["sandwich", "ramen", "sushi"] as const;
export type Food = (typeof FOODS)[number];

export interface AgentLife {
  readonly id: string;
  readonly needs: Needs;
  readonly at: Point;
  readonly plan: Plan;
  /** What it is eating, only while sitting at the lunch table. */
  readonly food?: Food;
  /** An offer from free-time choices for its next break; gone once used, and gone the moment work calls. */
  readonly wish?: Wish;
}

export interface World {
  readonly wings: number;
  readonly agents: ReadonlyMap<string, AgentLife>;
}

export const EMPTY_WORLD: World = { wings: 0, agents: new Map() };

/** Seconds ranges, picked with the injected random source. */
const DESK_REST = [30, 90] as const;
const SPOT_STAY = [60, 180] as const;
/** Lunch is a proper break, longer than a coffee: about ten to twenty minutes. */
const LUNCH_STAY = [600, 1200] as const;
const PLAY_TIME = [60, 150] as const;
/** How long a lone player waits at the ping-pong table for a partner. */
const LONE_WAIT = 40;
/** After a stay, the chance of going back to the desk instead of another spot. */
const BACK_TO_DESK = 0.25;

type Random = () => number;
const between = (random: Random, [low, high]: readonly [number, number]) => low + random() * (high - low);
const same = (a: Point, b: Point) => a.x === b.x && a.z === b.z;
const isBusy = (group: StatusGroup) => group === "working" || group === "needs-you";

/** Where an agent is, for the card's place line ("At the café", "Walking to the desk"). Undefined when away. */
export function where(agent: AgentLife): { place: PlaceId; walking: boolean } | undefined {
  switch (agent.plan.kind) {
    case "desk":
      return { place: "desk", walking: false };
    case "spot":
      return { place: agent.plan.spot, walking: false };
    case "doing":
      return { place: "doing", walking: false };
    case "walk":
      return { place: agent.plan.target.place, walking: true };
    case "away":
      return undefined;
  }
}

function walk(agent: AgentLife, to: Point, target: Target, wings: number): AgentLife {
  return { ...agent, plan: { kind: "walk", target, route: pathBetween(agent.at, to, wings), walked: 0 } };
}

function seatOf(spot: SpotId, seat: number): Point {
  const chair = spotById(spot).seats.at(seat);
  return chair ? { x: chair.x, z: chair.z } : DOOR;
}

function firstSight(row: LifeRow): AgentLife {
  if (row.group === "off") return { id: row.id, needs: FULL, at: DOOR, plan: { kind: "away" } };
  return { id: row.id, needs: FULL, at: row.desk, plan: { kind: "desk", rest: undefined } };
}

/**
 * Everyone the office names who life has not seen yet, placed where they first appear (at their desk, or away when
 * off shift). No time passes and nothing is chosen, so it can run whenever the team changes, before the first tick.
 * Returns the same world when there is nobody new.
 */
export function meet(world: World, rows: readonly LifeRow[]): World {
  const newcomers = rows.filter((row) => !world.agents.has(row.id));
  if (newcomers.length === 0) return world;
  const agents = new Map(world.agents);
  for (const row of newcomers) agents.set(row.id, firstSight(row));
  return { ...world, agents };
}

/** Work wins over a wish: whoever is called to work, or goes off shift, loses what free time offered. */
function withoutWish(agent: AgentLife): AgentLife {
  const { wish: _wish, ...rest } = agent;
  return rest;
}

const headingToDesk = (plan: Plan) => plan.kind === "walk" && plan.target.place === "desk";

/** Rule 1, work wins, and rule 2, shifts. Runs before free time so nothing can override it. */
function workAndShifts(agent: AgentLife, row: LifeRow, wings: number): AgentLife {
  const { plan } = agent;
  if (row.group === "off") {
    if (plan.kind === "away" || (plan.kind === "walk" && plan.target.place === "door")) return agent;
    return walk(agent, DOOR, { place: "door" }, wings); // clocking out
  }
  if (plan.kind === "away") {
    return walk({ ...agent, at: DOOR }, row.desk, { place: "desk" }, wings); // clocking in
  }
  if (!isBusy(row.group)) {
    // A free agent who was leaving (its shift came back) or whose desk moved heads to its desk.
    const leaving = plan.kind === "walk" && plan.target.place === "door";
    const deskMoved = plan.kind === "desk" && !same(agent.at, row.desk);
    return leaving || deskMoved ? walk(agent, row.desk, { place: "desk" }, wings) : agent;
  }
  if (plan.kind === "desk" && same(agent.at, row.desk)) {
    return plan.rest === undefined ? agent : { ...agent, plan: { kind: "desk", rest: undefined } };
  }
  return headingToDesk(plan) ? agent : walk(agent, row.desk, { place: "desk" }, wings);
}

function occupants(agents: ReadonlyMap<string, AgentLife>, spot: SpotId, except: string): AgentLife[] {
  return [...agents.values()].filter((other) => {
    if (other.id === except) return false;
    const { plan } = other;
    return (
      (plan.kind === "spot" && plan.spot === spot) || (plan.kind === "walk" && plan.target.place === spot)
    );
  });
}

function sittingAt(agents: ReadonlyMap<string, AgentLife>, spot: SpotId, except: string): AgentLife[] {
  return occupants(agents, spot, except).filter((other) => other.plan.kind === "spot");
}

/** The seat an agent sits in or is walking to, if any. */
function seatHeld(plan: Plan): number | undefined {
  if (plan.kind === "spot") return plan.seat;
  if (plan.kind === "walk" && "seat" in plan.target) return plan.target.seat;
  return undefined;
}

/** How close one agent stands to the side of another it came to be with. */
const BESIDE = 1.2;

/**
 * An activity of its own (a floor spot, or the side of a free teammate): walk there and do it with its words.
 * Undefined when it cannot be done now (the teammate left, was called to work or went away), so the dice decide.
 */
function goDoing(agent: AgentLife, wish: Wish, agents: ReadonlyMap<string, AgentLife>, wings: number) {
  if (wish.kind === "spot") return undefined;
  const target: Target = { place: "doing", bubble: wish.bubble };
  if (wish.kind === "floor") return walk(agent, wish.at, target, wings);
  const mate = agents.get(wish.teammate);
  if (mate === undefined || mate.id === agent.id || mate.plan.kind === "away") return undefined;
  return walk(agent, { x: mate.at.x + BESIDE, z: mate.at.z }, target, wings);
}

/** Pick a spot with room (not `leaving`), take its first empty seat and walk there; or rest at the desk. */
function goSomewhere(
  agent: AgentLife,
  row: LifeRow,
  agents: ReadonlyMap<string, AgentLife>,
  wings: number,
  random: Random,
  leaving?: SpotId,
): AgentLife {
  const { wish, ...rest } = agent; // a wish is used once, whether or not it can be followed
  if (wish !== undefined && wish.kind !== "spot" && followsWish(agent.needs, [], random)) {
    const doing = goDoing(rest, wish, agents, wings);
    if (doing !== undefined) return doing;
  }
  const wished = wish?.kind === "spot" ? wish.spot : undefined;
  return goToSpot(rest, row, agents, wings, random, leaving, wished);
}

function goToSpot(
  agent: AgentLife,
  row: LifeRow,
  agents: ReadonlyMap<string, AgentLife>,
  wings: number,
  random: Random,
  leaving?: SpotId,
  wished?: SpotId,
): AgentLife {
  const open = SPOTS.filter(
    (spot: Spot) => spot.id !== leaving && hasRoom(spot, occupants(agents, spot.id, agent.id).length),
  );
  const spot = chooseSpot(agent.needs, open, random, wished);
  if (!spot) return walk(agent, row.desk, { place: "desk" }, wings);
  const taken = new Set(occupants(agents, spot.id, agent.id).map((other) => seatHeld(other.plan)));
  const seat = spot.seats.findIndex((_, i) => !taken.has(i));
  return walk(agent, seatOf(spot.id, seat), { place: spot.id, seat }, wings);
}

/** Rule 3, free time: timers count down, and an ended timer picks the next place. */
function freeTime(
  agent: AgentLife,
  row: LifeRow,
  agents: ReadonlyMap<string, AgentLife>,
  seconds: number,
  wings: number,
  random: Random,
): AgentLife {
  const { plan } = agent;
  if (plan.kind === "desk") {
    const rest = (plan.rest ?? between(random, DESK_REST)) - seconds;
    return rest > 0
      ? { ...agent, plan: { kind: "desk", rest } }
      : goSomewhere(agent, row, agents, wings, random);
  }
  if (plan.kind === "doing") {
    const left = plan.left - seconds;
    if (left > 0) return { ...agent, plan: { ...plan, left } };
    return random() < BACK_TO_DESK
      ? walk(agent, row.desk, { place: "desk" }, wings)
      : goSomewhere(agent, row, agents, wings, random);
  }
  if (plan.kind !== "spot") return agent;

  if (spotById(plan.spot).pose === "play") {
    const partner = sittingAt(agents, plan.spot, agent.id).length > 0;
    if (partner && !plan.playing) {
      return { ...agent, plan: { ...plan, playing: true, left: between(random, PLAY_TIME) } };
    }
    if (!partner && plan.playing) return goSomewhere(agent, row, agents, wings, random, plan.spot);
    if (!partner) {
      const left = Math.min(plan.left, LONE_WAIT) - seconds;
      return left > 0
        ? { ...agent, plan: { ...plan, left } }
        : goSomewhere(agent, row, agents, wings, random, plan.spot);
    }
  }

  const left = plan.left - seconds;
  if (left > 0) return { ...agent, plan: { ...plan, left } };
  return random() < BACK_TO_DESK
    ? walk(agent, row.desk, { place: "desk" }, wings)
    : goSomewhere(agent, row, agents, wings, random, plan.spot);
}

const eating = (plan: Plan) => plan.kind === "spot" && plan.spot === "lunch";

/** Picks a food on sitting down at the lunch table, and drops it once the agent is anywhere else. */
function withFood(before: AgentLife, after: AgentLife, random: Random): AgentLife {
  if (!eating(after.plan)) {
    const { food: _food, ...rest } = after;
    return rest;
  }
  if (eating(before.plan) && after.food !== undefined) return after;
  return { ...after, food: FOODS.at(Math.floor(random() * FOODS.length)) ?? "sandwich" };
}

/**
 * Moves a walker along its route, keeping personal space from `others`; on arrival it sits, rests or leaves the
 * room. With no `others` (reduced motion), it simply arrives.
 */
function advance(
  agent: AgentLife,
  seconds: number,
  random: Random,
  others: readonly Point[] = [],
  wings = 0,
): AgentLife {
  const { plan } = agent;
  if (plan.kind !== "walk") return agent;
  const { target } = plan;
  const moved = stride(agent.at, plan, WALK_SPEED * seconds, seconds, others, wings);
  if (moved.walking.walked < pathLength(moved.walking.route)) {
    return { ...agent, at: moved.at, plan: { kind: "walk", target, ...moved.walking } };
  }
  const at = plan.route.at(-1) ?? agent.at;
  if (target.place === "door") return { ...agent, at, plan: { kind: "away" } };
  if (target.place === "desk") return { ...agent, at, plan: { kind: "desk", rest: undefined } };
  if (target.place === "doing") {
    const left = between(random, [FREE_TIME.floorStaySeconds / 4, FREE_TIME.floorStaySeconds]);
    return { ...agent, at, plan: { kind: "doing", left, bubble: target.bubble } };
  }
  return {
    ...agent,
    at,
    plan: {
      kind: "spot",
      spot: target.place,
      seat: target.seat,
      left: between(random, target.place === "lunch" ? LUNCH_STAY : SPOT_STAY),
      playing: false,
    },
  };
}

function updateNeeds(
  agent: AgentLife,
  row: LifeRow,
  agents: ReadonlyMap<string, AgentLife>,
  seconds: number,
  minute: number,
): Needs {
  if (row.group === "off") return agent.needs;
  const { plan } = agent;
  const drained = decay(agent.needs, seconds, isBusy(row.group), lunchRush(minute));
  if (plan.kind !== "spot") return drained;
  const filled = spotById(plan.spot).fills.reduce(
    (needs, { need, rate }) => fill(needs, need, seconds, rate),
    drained,
  );
  return sittingAt(agents, plan.spot, agent.id).length > 0 ? fill(filled, "company", seconds) : filled;
}

/** Where everyone else in the room is, for personal space: the other agents, then `bystanders` (you, the pets). */
function othersThan(
  id: string,
  agents: ReadonlyMap<string, AgentLife>,
  bystanders: readonly Point[],
): Point[] {
  const inRoom = [...agents.values()].filter((other) => other.id !== id && other.plan.kind !== "away");
  return [...inRoom.map((other) => other.at), ...bystanders];
}

/**
 * `minute` is the minute of the day on the computer's clock (see `day.ts`); it only changes how fast agents get
 * hungry. It defaults to 10:00, a quiet mid-morning, so callers that do not care about the time get a calm day.
 * `bystanders` are where you and the pets are, so agents step around you too.
 */
export function step(
  world: World,
  rows: readonly LifeRow[],
  seconds: number,
  random: Random,
  minute = 10 * 60,
  bystanders: readonly Point[] = [],
): World {
  const { wings } = world;
  const agents = new Map<string, AgentLife>();
  // Rules 1 and 2 for everyone first, so free time below sees who has just been called away.
  for (const row of rows) {
    const before = world.agents.get(row.id);
    agents.set(row.id, before ? workAndShifts(before, row, wings) : firstSight(row));
  }
  // Rule 3, then needs and walking. Agents later in the list see earlier agents' new choices, so two agents
  // never take the last seat at the same time.
  for (const row of rows) {
    const current = agents.get(row.id);
    if (!current) continue;
    const planned =
      row.group === "free" ? freeTime(current, row, agents, seconds, wings, random) : withoutWish(current);
    const needs = updateNeeds(planned, row, agents, seconds, minute);
    const others = othersThan(row.id, agents, bystanders);
    agents.set(
      row.id,
      withFood(current, advance({ ...planned, needs }, seconds, random, others, wings), random),
    );
  }
  return { wings, agents };
}

/** Reduced motion: every walker is where it was going, at once. Same rules, just no walking in between. */
export function arriveNow(world: World, random: Random): World {
  const agents = new Map(
    [...world.agents].map(
      ([id, agent]) => [id, withFood(agent, advance(agent, Infinity, random), random)] as const,
    ),
  );
  return { ...world, agents };
}
