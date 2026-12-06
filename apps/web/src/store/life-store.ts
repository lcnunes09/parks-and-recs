import { createStore } from "zustand/vanilla";
import {
  arriveNow,
  EMPTY_WORLD,
  meet,
  minuteOfDay,
  moodOf,
  movesBetween,
  moveWords,
  nameOf,
  NO_CHATS,
  spotWords,
  START_CEO,
  startPets,
  step,
  stepCeo,
  talk,
  stepPets,
  withInvite,
  withLines,
  toLifeRow,
  walkCeoTo,
  walkCeoToPlace,
  wingsFor,
  type CeoLife,
  type CeoPlace,
  type Chats,
  type LifeRow,
  type Mood,
  type Move,
  type PetLife,
  type Point,
  type Said,
  type SpotId,
  type Started,
  type World,
} from "../office-model/index.ts";
import { rowsOf, type OfficeActions, type OfficeState } from "./office-store.ts";

/** A social line said during the last tick, with when. */
export interface SaidLine {
  readonly at: number;
  readonly speaker: string;
  readonly text: string;
  /** Its conversation ("cafe-3") and where it was said ("the café"), so the log shows the lines together. */
  readonly conversation: string;
  readonly place: string;
  /** Written by the model from the fun budget. */
  readonly fun?: true;
}

/**
 * What the page sends the office to ask for model-written lines (see the server's `parseBanter`). No line and no
 * time of day: the model writes every line, and the office reads its own clock.
 */
export interface BanterAsk {
  readonly spot: string;
  readonly speakers: readonly string[];
  readonly moods: readonly string[];
  /** One line from the first speaker, inviting the second to join them; charged to the inviter only. */
  readonly invite?: true;
}

/** Asks the office for lines; undefined means none came, and the meeting ends quietly. */
export type AskForLines = (ask: BanterAsk) => Promise<readonly Said[] | undefined>;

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
  /** Who is talking to whom at each spot (office chat), and the lines said during the last tick. */
  readonly chats: Chats;
  readonly said: readonly SaidLine[];
  /** Conversations that started during the last tick. */
  readonly started: readonly Started[];
  /** What really happened during the last tick (arrivals, ping-pong, clocking out or in, invites). */
  readonly moves: readonly Move[];
  /** When the last tick ran, on this computer's clock. */
  readonly at: number;
}

export interface LifeActions {
  /**
   * Moves life on by `seconds`. `calm` is reduced motion: everyone arrives at once and the pets sleep. `canTalk`
   * is whether the fun budget is on: without it nobody meets to talk, and the chat shows only the moves.
   */
  readonly tick: (
    rows: readonly LifeRow[],
    wings: number,
    seconds: number,
    calm: boolean,
    canTalk?: boolean,
  ) => void;
  /** Places everyone the office names who life has not seen yet (see `meet`). No time passes. */
  readonly meet: (rows: readonly LifeRow[]) => void;
  /** Model-written lines for a meeting waiting for them (see `withLines`). */
  readonly withLines: (spot: SpotId, lines: readonly Said[]) => void;
  /** A model-written invite, shown over the inviter for a few seconds. */
  readonly withInvite: (speaker: string, text: string) => void;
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
    chats: NO_CHATS,
    said: [],
    started: [],
    moves: [],
    at: now(),
    meet: (rows) => {
      set((state) => {
        const world = meet(state.world, rows);
        // Nobody new: keep the same state, so nothing that reads life draws again.
        return world === state.world ? state : { world };
      });
    },
    withLines: (spot, lines) => {
      set((state) => ({ chats: withLines(state.chats, spot, lines) }));
    },
    withInvite: (speaker, text) => {
      set((state) => ({ chats: withInvite(state.chats, speaker, text) }));
    },
    tick: (rows, wings, seconds, calm, canTalk = false) => {
      set((state) => {
        // Personal space: everyone steps around everyone else, using where they were at the start of the tick.
        const petsAt = state.pets.map((pet) => pet.at);
        const time = now();
        const minute = minuteOfDay(new Date(time));
        const stepped = step({ ...state.world, wings }, rows, seconds, random, minute, [
          state.ceo.at,
          ...petsAt,
        ]);
        const world = calm ? arriveNow(stepped, random) : stepped;
        const agentsAt = [...world.agents.values()].filter((a) => a.plan.kind !== "away").map((a) => a.at);
        const ceo = stepCeo(state.ceo, calm ? Infinity : seconds, [...agentsAt, ...petsAt], wings);
        const you = { at: ceo.at, startedWalk: state.setOff };
        const pets = stepPets(state.pets, you, seconds, random, wings, calm, [...agentsAt, ceo.at]);
        // Free agents sitting together may meet, from the same seeded random; their words only ever come from
        // the model.
        const talked = talk(world, state.chats, seconds, random, canTalk);
        const said = talked.said.map(({ speaker, text, fun, spot, conversation }) => ({
          at: time,
          speaker,
          text,
          conversation,
          place: spotWords(spot),
          ...(fun ? { fun } : {}),
        }));
        return {
          world,
          ceo,
          pets,
          setOff: false,
          chats: talked.chats,
          said,
          started: talked.started,
          moves: movesBetween(state.world, world),
          at: time,
        };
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

/**
 * Meets the office's team the moment the office sends it, so everyone is in the room (and on their card) straight
 * away rather than after the first tick. The first tick can come late: drawing the 3D room the first time can keep
 * a slow computer busy for seconds.
 */
export function meetTeam(office: OfficeState, life: LifeStore): void {
  const rows = rowsOf(office);
  life.getState().meet(rows.map((row) => toLifeRow(row, row.member.seat)));
}

/** One tick of life from the office's current status: the glue the clock calls once a second. */
export function tickLife(
  office: OfficeState & Pick<OfficeActions, "say">,
  life: LifeStore,
  seconds: number,
  askForLines?: AskForLines,
): void {
  // Cloud work arrives under the teammate who did it, so everyone here lives in the building as usual.
  const rows = rowsOf(office);
  const wings = wingsFor(rows.map((row) => row.member.seat));
  const lived = life.getState().world.agents;
  const moods = new Map<string, Mood>(
    rows.map((row) => [row.agentId, moodOf(row.state, lived.get(row.agentId))]),
  );
  // Talk needs the model: with no fun budget (or no way to ask), nobody meets to talk.
  const canTalk = askForLines !== undefined && office.budget.on;
  life.getState().tick(
    rows.map((row) => toLifeRow(row, row.member.seat)),
    wings,
    seconds,
    office.reducedMotion,
    canTalk,
  );
  const { at, moves, said, started } = life.getState();
  const names = new Map(rows.map((row) => [row.agentId, nameOf(row)]));
  const named = (agentId: string) => names.get(agentId) ?? agentId;
  // What really happened goes to the log, at 0 tokens; life still never changes status.
  for (const move of moves) {
    const text = moveWords(move, named);
    if (text !== undefined) office.say({ at, from: move.agent, text, kind: "life" });
  }
  for (const { speaker, text, fun, conversation, place } of said)
    office.say({ at, from: speaker, text, kind: "social", conversation, place, ...(fun ? { fun } : {}) });
  if (!canTalk) return;
  const moodsOf = (speakers: readonly string[]) => speakers.map((speaker) => moods.get(speaker) ?? "happy");
  for (const { spot, speakers } of started) {
    void askForLines({ spot: placeLabel(spot), speakers, moods: moodsOf(speakers) }).then((lines) => {
      if (lines !== undefined) life.getState().withLines(spot, lines);
    });
  }
  // An invite: the move happens either way; the inviter's line comes only from the model, on the inviter's tab.
  for (const move of moves) {
    if (move.kind !== "invite") continue;
    const speakers = [move.agent, move.with];
    void askForLines({ spot: placeLabel(move.spot), speakers, moods: moodsOf(speakers), invite: true }).then(
      (lines) => {
        const line = lines?.find((said) => said.speaker === move.agent);
        if (line === undefined) return;
        life.getState().withInvite(move.agent, line.text);
        office.say({ at, from: move.agent, to: move.with, text: line.text, kind: "social", fun: true });
      },
    );
  }
}

/** "café" for "the café": the plain place name the model's prompt uses. */
function placeLabel(spot: SpotId): string {
  return spotWords(spot).replace(/^the /, "");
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
