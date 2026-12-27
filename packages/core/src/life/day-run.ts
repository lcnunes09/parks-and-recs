/**
 * One second of the office day, as a pure function. The office server runs it once a second; because it only
 * reads its inputs (never the clock or Math.random), any computer with the same seed and the same inputs ends up
 * with exactly the same office. That is what lets a refresh, a second tab or a second computer show one office.
 */
import type { WorkState } from "../state/index.ts";
import { hashText, randomFrom } from "../view/random.ts";
import { placeForSeat, wingsFor } from "../view/places.ts";
import { START_CEO, stepCeo, walkCeoTo, walkCeoToPlace, type CeoLife, type CeoPlace } from "./ceo.ts";
import { minuteOfDay } from "./day.ts";
import { movesBetween, type Move } from "./moves.ts";
import type { Point } from "./paths.ts";
import { startPets, stepPets, tellSpot, type PetLife } from "./pets.ts";
import { STATUS } from "../view/status.ts";
import { EMPTY_WORLD, meet, step, toLifeRow, type LifeRow, type Wish, type World } from "./step.ts";
import type { SpotId } from "./spots.ts";
import {
  NO_CHATS,
  talk,
  withInvite,
  withLines,
  type Chats,
  type Said,
  type SaidAt,
  type Started,
} from "./talk.ts";

/** Something that happened at a moment (`at`, milliseconds since 1970), which changes office life. */
export type LifeInput =
  /** An agent's work state changed (from the office's own record of events). */
  | (InputBase & { readonly kind: "status"; readonly agentId: string; readonly state: WorkState })
  /** You clicked somewhere on the floor, or on a place to go. */
  | (InputBase & { readonly kind: "walk"; readonly to: Point })
  | (InputBase & { readonly kind: "walk"; readonly place: CeoPlace })
  /** The model's lines for the meeting waiting at a spot (fun tokens). */
  | (InputBase & { readonly kind: "lines"; readonly spot: SpotId; readonly lines: readonly Said[] })
  /** The model's one line for an invite, shown over the inviter (fun tokens). */
  | (InputBase & { readonly kind: "invite"; readonly speaker: string; readonly text: string })
  /** You switched "Pixel comes to tell you" on or off (needs-you-alert). */
  | (InputBase & { readonly kind: "pixel_alert"; readonly on: boolean })
  /** What free-time choices offered an agent for its next break (only on a computer that has them switched on). */
  | (InputBase & { readonly kind: "wish"; readonly agent: string; readonly wish: Wish })
  /** Free-time choices were switched off: offers are forgotten and anyone doing something of their own stops. */
  | (InputBase & { readonly kind: "wishes_off" });

interface InputBase {
  readonly at: number;
  /** Unique and the same on every computer, so inputs at the same millisecond are always taken in one order. */
  readonly id: string;
}

/** The whole office at the end of one second. Plain data, so it can be saved and picked up again. */
export interface LifeFrame {
  /** Which second this is: `tickOf` the moment it ended. */
  readonly tick: number;
  /** The text every computer in this office shares; today's numbers come from it and the local date. */
  readonly officeSeed: string;
  /** Today's seed (`daySeed`). */
  readonly seed: number;
  /** Where today's random numbers have got to (see `randomFrom`). */
  readonly random: number;
  readonly states: ReadonlyMap<string, WorkState>;
  readonly world: World;
  readonly pets: readonly PetLife[];
  readonly ceo: CeoLife;
  readonly chats: Chats;
  /** You set off on a walk this second: the pets may come along. */
  readonly setOff: boolean;
  /** Since which second each agent has waited for your OK, for "longest wait first" (needs-you-alert). */
  readonly waitingSince: ReadonlyMap<string, number>;
  /** Whether Pixel goes to waiting desks ("Pixel comes to tell you"). */
  readonly pixelAlert: boolean;
}

/** What stays the same all day: who is on the team, at which seat, and whether people can meet to talk. */
export interface DaySettings {
  readonly seats: ReadonlyMap<string, number>;
  /** Talk needs the fun budget; without it nobody meets to talk. */
  readonly canTalk: boolean;
  /** "Pixel comes to tell you" when the day starts; later changes are `pixel_alert` inputs. On if left out. */
  readonly pixelAlert?: boolean;
}

/** One second lived: the new frame, and what happened in it for the chat. */
export interface Lived {
  readonly frame: LifeFrame;
  readonly moves: readonly Move[];
  readonly said: readonly SaidAt[];
  readonly started: readonly Started[];
}

/** The number of the second that contains `ms`. Every computer counts seconds the same way. */
export function tickOf(ms: number): number {
  return Math.floor(ms / 1000);
}

/** The computer's local date (CLAUDE.md: its own time zone), as text such as "2026-12-07". */
function localDate(date: Date): string {
  return `${String(date.getFullYear())}-${String(date.getMonth() + 1)}-${String(date.getDate())}`;
}

/** Today's seed: the same all day, different tomorrow, and the same on every computer sharing `officeSeed`. */
export function daySeed(date: Date, officeSeed: string): number {
  return hashText(`${localDate(date)}|${officeSeed}`);
}

function rowsOf(states: ReadonlyMap<string, WorkState>, settings: DaySettings): LifeRow[] {
  return [...settings.seats].map(([agentId, seat]) =>
    toLifeRow({ agentId, state: states.get(agentId) ?? "idle" }, seat),
  );
}

const wingsOf = (settings: DaySettings) => wingsFor([...settings.seats.values()]);

/** The office at second `tick`: everyone idle at their desk, you at yours, the pets asleep. */
export function startFrame(tick: number, officeSeed: string, settings: DaySettings): LifeFrame {
  const seed = daySeed(new Date(tick * 1000), officeSeed);
  const states = new Map([...settings.seats.keys()].map((agentId) => [agentId, "idle" as const]));
  return {
    tick,
    officeSeed,
    seed,
    random: seed,
    states,
    world: meet({ ...EMPTY_WORLD, wings: wingsOf(settings) }, rowsOf(states, settings)),
    pets: startPets(),
    ceo: START_CEO,
    chats: NO_CHATS,
    setOff: false,
    waitingSince: new Map(),
    pixelAlert: settings.pixelAlert ?? true,
  };
}

/** Where Pixel should go: beside the desk of each agent waiting for you, longest wait first (then by seat). */
function waitingDesks(frame: LifeFrame, settings: DaySettings): Point[] {
  if (!frame.pixelAlert) return [];
  return [...frame.waitingSince]
    .flatMap(([agentId, since]) => {
      const seat = settings.seats.get(agentId);
      return seat === undefined ? [] : [{ since, seat }];
    })
    .sort((a, b) => a.since - b.since || a.seat - b.seat)
    .map(({ seat }) => tellSpot(placeForSeat(seat)));
}

/** Starts or ends an agent's wait for you; a wait that carries on keeps its first second. */
function withWait(frame: LifeFrame, agentId: string, state: WorkState): ReadonlyMap<string, number> {
  const waiting = new Map(frame.waitingSince);
  if (state !== "blocked") waiting.delete(agentId);
  else if (!waiting.has(agentId)) waiting.set(agentId, frame.tick);
  return waiting;
}

/**
 * A wish is held only by someone free and still waiting to choose (at the desk or at a spot). One that comes late,
 * for someone called to work, away or already walking off, is dropped.
 */
function withWish(frame: LifeFrame, agentId: string, wish: Wish): LifeFrame {
  const agent = frame.world.agents.get(agentId);
  const state = frame.states.get(agentId);
  // eslint-disable-next-line security/detect-object-injection -- state is a typed WorkState, a fixed list
  if (agent === undefined || state === undefined || STATUS[state].group !== "free") return frame;
  const waiting = agent.plan.kind === "desk" || agent.plan.kind === "spot" || agent.plan.kind === "doing";
  if (!waiting) return frame;
  const agents = new Map(frame.world.agents).set(agentId, { ...agent, wish });
  return { ...frame, world: { ...frame.world, agents } };
}

/** Free-time choices turned off: every held offer goes, and anyone on an activity of their own leaves it. */
function withoutWishes(frame: LifeFrame): LifeFrame {
  const agents = new Map(
    [...frame.world.agents].map(([id, agent]) => {
      const { wish: _wish, ...rest } = agent;
      const { plan } = rest;
      const onOwn = plan.kind === "doing" || (plan.kind === "walk" && plan.target.place === "doing");
      // Back to the usual routine: a free agent away from its desk walks there, then the dice decide.
      return [id, onOwn ? { ...rest, plan: { kind: "desk" as const, rest: undefined } } : rest] as const;
    }),
  );
  return { ...frame, world: { ...frame.world, agents } };
}

/** Earlier first; at the same millisecond, by id. */
const byTime = (a: LifeInput, b: LifeInput) => a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

function applyInput(frame: LifeFrame, input: LifeInput, settings: DaySettings): LifeFrame {
  if (input.kind === "status") {
    if (!settings.seats.has(input.agentId)) return frame;
    return {
      ...frame,
      states: new Map(frame.states).set(input.agentId, input.state),
      waitingSince: withWait(frame, input.agentId, input.state),
    };
  }
  if (input.kind === "pixel_alert") return { ...frame, pixelAlert: input.on };
  if (input.kind === "wish") return withWish(frame, input.agent, input.wish);
  if (input.kind === "wishes_off") return withoutWishes(frame);
  if (input.kind === "lines") return { ...frame, chats: withLines(frame.chats, input.spot, input.lines) };
  if (input.kind === "invite") return { ...frame, chats: withInvite(frame.chats, input.speaker, input.text) };
  const wings = wingsOf(settings);
  const ceo =
    "to" in input ? walkCeoTo(frame.ceo, input.to, wings) : walkCeoToPlace(frame.ceo, input.place, wings);
  return { ...frame, ceo, setOff: true };
}

/**
 * Lives the next second. Inputs that happened during the second just gone are applied first, in time order, then
 * everyone moves on by one second. `inputs` may hold others; only those inside that second are used. The first
 * second of a new local day is a fresh start instead (see below).
 */
export function nextFrame(frame: LifeFrame, inputs: readonly LifeInput[], settings: DaySettings): Lived {
  const tick = frame.tick + 1;
  const from = frame.tick * 1000;
  const due = inputs.filter((input) => input.at >= from && input.at < from + 1000).sort(byTime);
  const ready = due.reduce((current, input) => applyInput(current, input, settings), frame);

  const now = new Date(tick * 1000);
  // A new local day starts fresh, the same on every computer: everyone at their desk, new numbers for the day.
  // Only what everyone is doing (and how long they have waited for you, and Pixel's switch) carries over. An office started after midnight therefore matches one that ran.
  if (localDate(now) !== localDate(new Date(from))) {
    const fresh = startFrame(tick, ready.officeSeed, settings);
    const carried = { states: ready.states, waitingSince: ready.waitingSince, pixelAlert: ready.pixelAlert };
    return { frame: { ...fresh, ...carried }, moves: [], said: [], started: [] };
  }
  const cursor = randomFrom(ready.random);
  const random = cursor.next;

  const wings = wingsOf(settings);
  const rows = rowsOf(ready.states, settings);
  // Personal space: everyone steps around everyone else, using where they were at the start of the second.
  const petsAt = ready.pets.map((pet) => pet.at);
  const world = step({ ...ready.world, wings }, rows, 1, random, minuteOfDay(now), [ready.ceo.at, ...petsAt]);
  const agentsAt = [...world.agents.values()].filter((a) => a.plan.kind !== "away").map((a) => a.at);
  const ceo = stepCeo(ready.ceo, 1, [...agentsAt, ...petsAt], wings);
  const pets = stepPets(
    ready.pets,
    { at: ceo.at, startedWalk: ready.setOff },
    1,
    random,
    wings,
    false,
    [...agentsAt, ceo.at],
    waitingDesks(ready, settings),
  );
  const talked = talk(world, ready.chats, 1, random, settings.canTalk);

  return {
    frame: {
      ...ready,
      tick,
      random: cursor.position(),
      world,
      ceo,
      pets,
      chats: talked.chats,
      setOff: false,
    },
    moves: movesBetween(ready.world, world),
    said: talked.said,
    started: talked.started,
  };
}
