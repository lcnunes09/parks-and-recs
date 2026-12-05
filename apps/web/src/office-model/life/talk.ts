import { chooseExchange, fill, NO_MEMORY, remember, type Memory } from "./choose-exchange.ts";
import { dayPart, EXCHANGES, type DayPart } from "./exchanges.ts";
import type { Mood } from "./mood.ts";
import { SPOTS, type SpotId } from "./spots.ts";
import type { World } from "./step.ts";

/**
 * Social chat: `talk(world, chats, seconds, random, …)` returns the conversations `seconds` later and the lines
 * just said. Like `step`, it is a pure reducer with an injected random source, so the same seed gives the same
 * conversations and every spec scenario is a short test. It reads where agents sit and never moves anyone.
 */

/** One line of a conversation. */
export interface Said {
  readonly speaker: string;
  readonly text: string;
  /** Written by the model from the office's token budget, not from the written set. */
  readonly fun?: true;
}

/** A conversation that just started: the page may ask the office for model-written lines for it. */
export interface Started {
  readonly spot: SpotId;
  /** Who takes part, in speaking order. */
  readonly speakers: readonly string[];
  /** The time of day, for the model's prompt. */
  readonly part: DayPart;
  /** The line it opened with (already said by the first speaker), for the model to answer. */
  readonly opener: string;
}

/** A line just said at a spot, for the chat log. */
export interface SaidAt extends Said {
  readonly spot: SpotId;
  /** Which conversation the line belongs to ("cafe-3"), so the chat log can show its lines together. */
  readonly conversation: string;
}

export interface Conversation {
  readonly id: string;
  readonly lines: readonly Said[];
  /** The line being said now, and how many seconds it has left. */
  readonly index: number;
  readonly left: number;
}

export interface Chats {
  /** At most one conversation per spot. */
  readonly running: ReadonlyMap<SpotId, Conversation>;
  /** Seconds before a new conversation may start at a spot that has company. */
  readonly waits: ReadonlyMap<SpotId, number>;
  /** Which exchanges were said, and when, so none comes back within the hour (see `choose-exchange.ts`). */
  readonly memory: Memory;
  /** How many conversations have started, for each one's id. */
  readonly count: number;
}

export const NO_CHATS: Chats = { running: new Map(), waits: new Map(), memory: NO_MEMORY, count: 0 };

/** What the office already shows about everyone, for exchanges about them. All optional: none is needed. */
export interface TalkFacts {
  /** Personal names ("Priya"), for `{a}` and `{b}`. */
  readonly names?: ReadonlyMap<string, string>;
  /** Job titles ("Reviewer"). */
  readonly jobs?: ReadonlyMap<string, string>;
  /** Hand-offs today, as "from>to" agent ids. */
  readonly handoffs?: ReadonlySet<string>;
  readonly day?: "busy" | "quiet" | undefined;
}

/** How long each line shows as a bubble. */
export const LINE_SECONDS = 4;
/** The pause between conversations at a spot. */
const PAUSE = [20, 60] as const;

type Random = () => number;
const pause = (random: Random) => PAUSE[0] + random() * (PAUSE[1] - PAUSE[0]);

/** Everyone sitting at a spot (not walking to it), in a fixed order so the seed alone decides who speaks. */
function sittersAt(world: World, spot: SpotId): string[] {
  return [...world.agents.values()]
    .filter(({ plan }) => plan.kind === "spot" && plan.spot === spot)
    .map(({ id }) => id)
    .sort();
}

/**
 * The next conversation at a spot: an exchange chosen for two of the people sitting there (A opens, B answers,
 * then A, then B), with their names filled in. Nothing when every fitting exchange was said in the last hour.
 */
function compose(
  spot: SpotId,
  sitters: readonly string[],
  random: Random,
  minute: number,
  moods: ReadonlyMap<string, Mood>,
  memory: Memory,
  facts: TalkFacts,
): { readonly lines: Said[]; readonly memory: Memory } | undefined {
  const first = Math.floor(random() * sitters.length);
  const a = sitters.at(first) ?? "";
  const b = sitters.at((first + 1) % sitters.length) ?? "";
  const chosen = chooseExchange(
    EXCHANGES,
    [
      [a, b],
      [b, a],
    ],
    {
      spot,
      part: dayPart(minute),
      moods,
      jobs: facts.jobs ?? new Map(),
      handoffs: facts.handoffs ?? new Set(),
      day: facts.day,
    },
    memory,
    minute,
    random,
  );
  if (chosen === undefined) return undefined;
  const names = facts.names ?? new Map();
  const lines = chosen.exchange.lines.map((text, i) => ({
    speaker: i % 2 === 0 ? chosen.a : chosen.b,
    text: fill(text, chosen.a, chosen.b, names),
  }));
  return { lines, memory: remember(memory, chosen.exchange.id, minute, chosen.newRound) };
}

/** Moves every spot's conversation on by `seconds`; `minute` is the minute of the local day. */
export function talk(
  world: World,
  chats: Chats,
  seconds: number,
  random: Random,
  minute: number,
  moods: ReadonlyMap<string, Mood>,
  facts: TalkFacts = {},
): { readonly chats: Chats; readonly said: readonly SaidAt[]; readonly started: readonly Started[] } {
  const running = new Map(chats.running);
  const waits = new Map(chats.waits);
  let memory = chats.memory;
  let count = chats.count;
  const said: SaidAt[] = [];
  const started: Started[] = [];
  const end = (spot: SpotId) => {
    running.delete(spot);
    waits.set(spot, pause(random));
  };

  for (const { id: spot } of SPOTS) {
    const sitters = sittersAt(world, spot);
    const now = running.get(spot);
    if (now) {
      // Work interrupts: the moment a speaker leaves the spot, the conversation stops.
      if (now.lines.some(({ speaker }) => !sitters.includes(speaker))) {
        end(spot);
        continue;
      }
      const left = now.left - seconds;
      if (left > 0) {
        running.set(spot, { ...now, left });
        continue;
      }
      const index = now.index + 1;
      const line = now.lines.at(index);
      if (line === undefined) {
        end(spot);
        continue;
      }
      running.set(spot, { ...now, index, left: LINE_SECONDS });
      said.push({ ...line, spot, conversation: now.id });
      continue;
    }
    // Nobody to talk to.
    if (sitters.length < 2) {
      waits.delete(spot);
      continue;
    }
    const wait = (waits.get(spot) ?? pause(random)) - seconds;
    if (wait > 0) {
      waits.set(spot, wait);
      continue;
    }
    const next = compose(spot, sitters, random, minute, moods, memory, facts);
    const opening = next?.lines[0];
    // Everything that fits was said in the last hour: a quiet spell, then try again.
    if (next === undefined || opening === undefined) {
      waits.set(spot, pause(random));
      continue;
    }
    memory = next.memory;
    count += 1;
    const id = `${spot}-${String(count)}`;
    waits.delete(spot);
    running.set(spot, { id, lines: next.lines, index: 0, left: LINE_SECONDS });
    said.push({ ...opening, spot, conversation: id });
    started.push({
      spot,
      speakers: [...new Set(next.lines.map((line) => line.speaker))],
      part: dayPart(minute),
      opener: opening.text,
    });
  }
  return { chats: { running, waits, memory, count }, said, started };
}

/**
 * Lines from the model for a conversation already running: they replace the written lines still to come, so the
 * opening line stays and the speakers carry on in turn. Lines for another spot, or from someone not in the
 * conversation, are ignored (the written lines go on).
 */
export function withLines(chats: Chats, spot: SpotId, lines: readonly Said[]): Chats {
  const now = chats.running.get(spot);
  if (now === undefined || lines.length === 0) return chats;
  const speakers = new Set(now.lines.map((line) => line.speaker));
  if (!lines.every((line) => speakers.has(line.speaker))) return chats;
  const fun = lines.map(({ speaker, text }) => ({ speaker, text, fun: true as const }));
  const running = new Map(chats.running).set(spot, {
    ...now,
    lines: [...now.lines.slice(0, now.index + 1), ...fun],
  });
  return { ...chats, running };
}

/** What each agent is saying right now, for the bubbles over their heads. */
export function speaking(chats: Chats): ReadonlyMap<string, string> {
  const now = new Map<string, string>();
  for (const { lines, index } of chats.running.values()) {
    const line = lines.at(index);
    if (line) now.set(line.speaker, line.text);
  }
  return now;
}
