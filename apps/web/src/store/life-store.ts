import { createStore } from "zustand/vanilla";
import {
  arriveNow,
  EMPTY_WORLD,
  minuteOfDay,
  moodOf,
  NO_CHATS,
  START_CEO,
  startPets,
  step,
  stepCeo,
  talk,
  stepPets,
  SPOTS,
  STATUS,
  stepCrewNeeds,
  withLines,
  toLifeRow,
  walkCeoTo,
  walkCeoToPlace,
  wingsFor,
  type CeoLife,
  type CeoPlace,
  type Chats,
  type LifeRow,
  type CrewMember,
  type Mood,
  type Needs,
  type PetLife,
  type Point,
  type Said,
  type SpotId,
  type Started,
  type TalkFacts,
  type World,
  nameOf,
  roleOf,
  type Named,
} from "../office-model/index.ts";
import type { ChatLine } from "../office-model/chat/work-line.ts";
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

/** What the page sends the office to ask for model-written lines (see the server's `parseBanter`). */
export interface BanterAsk {
  readonly spot: string;
  readonly speakers: readonly string[];
  readonly moods: readonly string[];
  readonly part: Started["part"];
  /** The opening line, already said, for the model to reply to. */
  readonly opener: string;
}

/** Asks the office for lines; undefined means "use the written ones". */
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
  /** The Cloud crew's needs: they stay at their patio desks, so only their work changes these. */
  readonly crew: ReadonlyMap<string, Needs>;
}

export interface LifeActions {
  /** Moves life on by `seconds`. `calm` is reduced motion: everyone arrives at once and the pets sleep. */
  readonly tick: (
    rows: readonly LifeRow[],
    wings: number,
    seconds: number,
    calm: boolean,
    moods?: ReadonlyMap<string, Mood>,
    /** What the office shows about everyone (names, jobs, today's hand-offs), for the conversations. */
    facts?: TalkFacts,
  ) => void;
  /** Moves the Cloud crew's needs on by `seconds` (see `crew-needs.ts`). */
  readonly tickCrew: (crew: readonly CrewMember[], seconds: number) => void;
  /** Model-written lines for a running conversation (see `withLines`). */
  readonly withLines: (spot: SpotId, lines: readonly Said[]) => void;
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
    crew: new Map(),
    tickCrew: (crew, seconds) => {
      set((state) => ({ crew: stepCrewNeeds(state.crew, crew, seconds) }));
    },
    withLines: (spot, lines) => {
      set((state) => ({ chats: withLines(state.chats, spot, lines) }));
    },
    tick: (rows, wings, seconds, calm, moods = new Map(), facts = {}) => {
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
        // Free agents sitting together chat, from the same seeded random: 0 tokens.
        const talked = talk(world, state.chats, seconds, random, minute, moods, facts);
        const said = talked.said.map(({ speaker, text, fun, spot, conversation }) => ({
          at: time,
          speaker,
          text,
          conversation,
          place: spotWords(spot),
          ...(fun ? { fun } : {}),
        }));
        return { world, ceo, pets, setOff: false, chats: talked.chats, said, started: talked.started };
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
export function tickLife(
  office: OfficeState & Pick<OfficeActions, "say">,
  life: LifeStore,
  seconds: number,
  askForLines?: AskForLines,
): void {
  // The Cloud crew work from the patio and do not take breaks in the building; only their needs move.
  const all = rowsOf(office);
  const rows = all.filter((row) => row.cloudDesk === undefined);
  life.getState().tickCrew(
    all.flatMap((row) =>
      row.cloudDesk === undefined
        ? []
        : [{ agentId: row.agentId, busy: STATUS[row.state].group === "working" }],
    ),
    seconds,
  );
  const wings = wingsFor(rows.map((row) => row.member.seat));
  const lived = life.getState().world.agents;
  const moods = new Map<string, Mood>(
    rows.map((row) => [row.agentId, moodOf(row.state, lived.get(row.agentId))]),
  );
  life.getState().tick(
    rows.map((row) => toLifeRow(row, row.member.seat)),
    wings,
    seconds,
    office.reducedMotion,
    moods,
    talkFactsOf(rows, office.chat, Date.now()),
  );
  // The social lines go to the chat log; life still never changes status.
  for (const { at, speaker, text, fun, conversation, place } of life.getState().said)
    office.say({ at, from: speaker, text, kind: "social", conversation, place, ...(fun ? { fun } : {}) });
  // With the fun budget on, ask the office for model-written lines; until they come (or if they never do),
  // the written lines carry on.
  if (askForLines === undefined || !office.budget.on) return;
  for (const { spot, speakers, part, opener } of life.getState().started) {
    const ask = {
      spot: placeLabel(spot),
      speakers,
      moods: speakers.map((speaker) => moods.get(speaker) ?? "happy"),
      part,
      opener,
    };
    void askForLines(ask).then((lines) => {
      if (lines !== undefined) life.getState().withLines(spot, lines);
    });
  }
}

/** A day with this many work lines or more is busy; with this many or fewer, quiet. */
const BUSY_DAY = 30;
const QUIET_DAY = 3;

const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();

/**
 * What the conversations may draw on, all already on the page: names and jobs from the Team list, and today's
 * hand-offs and how busy the day is from the chat's work lines. Never what anyone worked on.
 */
export function talkFactsOf(
  rows: readonly (Named & { readonly agentId: string })[],
  chat: readonly ChatLine[],
  now: number,
): TalkFacts {
  const today = chat.filter((line) => line.kind === "work" && sameDay(line.at, now));
  const handoffs = new Set(
    today.flatMap((line) =>
      line.to !== undefined && line.text.startsWith("Over to you") ? [`${line.from}>${line.to}`] : [],
    ),
  );
  return {
    names: new Map(rows.map((row) => [row.agentId, nameOf(row)])),
    jobs: new Map(
      rows.flatMap((row) => {
        const job = roleOf(row);
        return job === undefined ? [] : [[row.agentId, job] as const];
      }),
    ),
    handoffs,
    day: today.length >= BUSY_DAY ? "busy" : today.length <= QUIET_DAY ? "quiet" : undefined,
  };
}

/** "the café": the place's words, as the chat log and the card say them. */
function spotWords(spot: SpotId): string {
  return SPOTS.find((s) => s.id === spot)?.words ?? spot;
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
