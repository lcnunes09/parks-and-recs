import { createStore } from "zustand/vanilla";
import {
  arriveNow,
  EMPTY_WORLD,
  minuteOfDay,
  START_CEO,
  startPets,
  step,
  stepCeo,
  stepPets,
  toLifeRow,
  walkCeoTo,
  walkCeoToPlace,
  wingsFor,
  type CeoLife,
  type CeoPlace,
  type LifeRow,
  type PetLife,
  type Point,
  type World,
} from "../office-model/index.ts";
import { rowsOf, type OfficeState } from "./office-store.ts";

/**
 * Office life's state, kept apart from the office store on purpose: status, Needs you and the Board live in
 * the office store and never wait for, or read from, life. Life reads status; nothing reads life back.
 */
export interface LifeState {
  readonly world: World;
  readonly pets: readonly PetLife[];
  readonly ceo: CeoLife;
  /** You set off on a walk since the last tick: the pets may come along. */
  readonly setOff: boolean;
}

export interface LifeActions {
  /** Moves life on by `seconds`. `calm` is reduced motion: everyone arrives at once and the pets sleep. */
  readonly tick: (rows: readonly LifeRow[], wings: number, seconds: number, calm: boolean) => void;
  readonly walkTo: (point: Point, wings: number) => void;
  readonly walkToPlace: (place: CeoPlace, wings: number) => void;
}

export type LifeStore = ReturnType<typeof createLifeStore>;

export interface LifeStoreDeps {
  /** A seeded random source, injected so tests (and the design screenshots) can replay the same day. */
  readonly random: () => number;
  /** The computer's clock in milliseconds, injected so tests can pick the time of day. Defaults to `Date.now`. */
  readonly now?: () => number;
}

/** A factory (not a global), like the office store, so every test gets a fresh one. */
export function createLifeStore({ random, now = Date.now }: LifeStoreDeps) {
  return createStore<LifeState & LifeActions>()((set) => ({
    world: EMPTY_WORLD,
    pets: startPets(),
    ceo: START_CEO,
    setOff: false,
    tick: (rows, wings, seconds, calm) => {
      set((state) => {
        // Personal space: everyone steps around everyone else, using where they were at the start of the tick.
        const petsAt = state.pets.map((pet) => pet.at);
        const minute = minuteOfDay(new Date(now()));
        const stepped = step({ ...state.world, wings }, rows, seconds, random, minute, [
          state.ceo.at,
          ...petsAt,
        ]);
        const world = calm ? arriveNow(stepped, random) : stepped;
        const agentsAt = [...world.agents.values()].filter((a) => a.plan.kind !== "away").map((a) => a.at);
        const ceo = stepCeo(state.ceo, calm ? Infinity : seconds, [...agentsAt, ...petsAt], wings);
        const you = { at: ceo.at, startedWalk: state.setOff };
        const pets = stepPets(state.pets, you, seconds, random, wings, calm, [...agentsAt, ceo.at]);
        return { world, ceo, pets, setOff: false };
      });
    },
    walkTo: (point, wings) => {
      set((state) => ({ ceo: walkCeoTo(state.ceo, point, wings), setOff: true }));
    },
    walkToPlace: (place, wings) => {
      set((state) => ({ ceo: walkCeoToPlace(state.ceo, place, wings), setOff: true }));
    },
  }));
}

/** One tick of life from the office's current status: the glue the clock calls once a second. */
export function tickLife(office: OfficeState, life: LifeStore, seconds: number): void {
  // The Cloud crew work from the patio and do not take breaks in the building.
  const rows = rowsOf(office).filter((row) => row.cloudDesk === undefined);
  const wings = wingsFor(rows.map((row) => row.member.seat));
  life.getState().tick(
    rows.map((row) => toLifeRow(row, row.member.seat)),
    wings,
    seconds,
    office.reducedMotion,
  );
}

/** The real time that passed is used, but never more than this, so a sleeping laptop does not fast-forward. */
const MAX_STEP_SECONDS = 5;

export interface LifeClockDeps {
  /** Calls `run` every `ms` milliseconds; returns how to stop. `setInterval` in the browser. */
  readonly every: (run: () => void, ms: number) => () => void;
  readonly now: () => number;
  readonly tick: (seconds: number) => void;
}

/** Ticks life once a second. Clock and timer are injected (Dependency Inversion), so tests need no waiting. */
export function startLifeClock({ every, now, tick }: LifeClockDeps): () => void {
  let last = now();
  return every(() => {
    const current = now();
    const seconds = Math.min(MAX_STEP_SECONDS, (current - last) / 1000);
    last = current;
    if (seconds > 0) tick(seconds);
  }, 1000);
}
