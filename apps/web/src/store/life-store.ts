import { createStore } from "zustand/vanilla";
import {
  EMPTY_WORLD,
  START_CEO,
  startPets,
  type CeoLife,
  type CeoPlace,
  type LifeView,
  type PetLife,
  type Point,
  type World,
} from "@parks-and-recs/core";
import type { ConnectionEvent, WalkTo } from "../live/office-connection.ts";

/**
 * Office life as this window shows it: the office's latest second, nothing more. The office runs life (the same
 * day for every tab, every refresh and, later, every computer); a window only draws it and sends your walks.
 * Kept apart from the office store on purpose: status, Needs you and the Board never wait for life.
 */
export interface LifeState {
  /** The office's second this shows, or undefined before the first frame arrives. */
  readonly tick: number | undefined;
  readonly world: World;
  readonly pets: readonly PetLife[];
  readonly ceo: CeoLife;
  /** Who is speaking now and what they say, for the bubbles over their heads. */
  readonly speaking: ReadonlyMap<string, string>;
}

export interface LifeActions {
  /** Draws a frame from the office. An older frame than the one showing (it came late) is ignored. */
  readonly show: (view: LifeView) => void;
  /** Your click on the floor: sent to the office, which moves you in its next second. */
  readonly walkTo: (point: Point) => void;
  /** One of your places (Walk to on your card, or your desk in the room). */
  readonly walkToPlace: (place: CeoPlace) => void;
}

export type LifeStore = ReturnType<typeof createLifeStore>;

export interface LifeStoreDeps {
  /**
   * Sends a walk to the office; returns whether it went (only while the window is live). Left out, as in tests and
   * the still room, a click does nothing.
   */
  readonly walk?: (to: WalkTo) => boolean;
}

/** A factory (not a global), like the office store, so every test gets a fresh one. */
export function createLifeStore({ walk }: LifeStoreDeps = {}) {
  return createStore<LifeState & LifeActions>()((set) => ({
    tick: undefined,
    world: EMPTY_WORLD,
    pets: startPets(),
    ceo: START_CEO,
    speaking: new Map(),
    show: (view) => {
      set((state) => {
        if (state.tick !== undefined && view.tick <= state.tick) return state;
        return {
          tick: view.tick,
          world: { wings: view.wings, agents: new Map(view.agents.map((agent) => [agent.id, agent])) },
          pets: view.pets,
          ceo: view.ceo,
          speaking: new Map(view.speaking.map(({ speaker, text }) => [speaker, text])),
        };
      });
    },
    // Nothing moves here: the office decides where you go, so every window shows the same walk.
    walkTo: (point) => {
      walk?.({ to: point });
    },
    walkToPlace: (place) => {
      walk?.({ place });
    },
  }));
}

/** Passes the life in an office message to the life store: the picture on connect, then each second. */
export function showLifeFrom(event: ConnectionEvent, life: LifeStore): void {
  if (event.type === "life") life.getState().show(event.life);
  if (event.type === "snapshot" && event.life !== undefined) life.getState().show(event.life);
}
