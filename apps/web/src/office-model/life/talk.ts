import { DAY_LINES, dayPart, MOOD_LINES, SPOT_LINES } from "./lines.ts";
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
  readonly part: "morning" | "lunch" | "afternoon" | "evening";
}

/** A line just said at a spot, for the chat log. */
export interface SaidAt extends Said {
  readonly spot: SpotId;
}

export interface Conversation {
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
  /** The last line said at each spot, so no line is said twice in a row. */
  readonly last: ReadonlyMap<SpotId, string>;
}

export const NO_CHATS: Chats = { running: new Map(), waits: new Map(), last: new Map() };

/** How long each line shows as a bubble. */
export const LINE_SECONDS = 4;
/** The pause between conversations at a spot. */
const PAUSE = [20, 60] as const;
/** How many lines a conversation has. */
const LENGTH = [2, 4] as const;

type Random = () => number;
const pause = (random: Random) => PAUSE[0] + random() * (PAUSE[1] - PAUSE[0]);
const pick = <T>(items: readonly T[], random: Random): T | undefined =>
  items.at(Math.floor(random() * items.length));

/** Everyone sitting at a spot (not walking to it), in a fixed order so the seed alone decides who speaks. */
function sittersAt(world: World, spot: SpotId): string[] {
  return [...world.agents.values()]
    .filter(({ plan }) => plan.kind === "spot" && plan.spot === spot)
    .map(({ id }) => id)
    .sort();
}

function compose(
  spot: SpotId,
  sitters: readonly string[],
  random: Random,
  minute: number,
  moods: ReadonlyMap<string, Mood>,
  previous: string | undefined,
): Said[] {
  const count = LENGTH[0] + Math.floor(random() * (LENGTH[1] - LENGTH[0] + 1));
  const first = Math.floor(random() * sitters.length);
  const part = dayPart(minute);
  const lines: Said[] = [];
  let before = previous;
  for (let i = 0; i < count; i++) {
    const speaker = sitters.at((first + i) % sitters.length) ?? "";
    const mood = moods.get(speaker);
    const pool = [
      ...(SPOT_LINES.get(spot) ?? []),
      ...(mood ? (MOOD_LINES.get(mood) ?? []) : []),
      ...(part ? (DAY_LINES.get(part) ?? []) : []),
    ].filter((text) => text !== before && !lines.some((line) => line.text === text));
    const text = pick(pool, random) ?? "";
    lines.push({ speaker, text });
    before = text;
  }
  return lines;
}

/** Moves every spot's conversation on by `seconds`; `minute` is the minute of the local day. */
export function talk(
  world: World,
  chats: Chats,
  seconds: number,
  random: Random,
  minute: number,
  moods: ReadonlyMap<string, Mood>,
): { readonly chats: Chats; readonly said: readonly SaidAt[]; readonly started: readonly Started[] } {
  const running = new Map(chats.running);
  const waits = new Map(chats.waits);
  const last = new Map(chats.last);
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
      said.push({ ...line, spot });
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
    const lines = compose(spot, sitters, random, minute, moods, last.get(spot));
    const opening = lines[0];
    if (opening === undefined) continue;
    waits.delete(spot);
    running.set(spot, { lines, index: 0, left: LINE_SECONDS });
    last.set(spot, lines.at(-1)?.text ?? opening.text);
    said.push({ ...opening, spot });
    started.push({
      spot,
      speakers: [...new Set(lines.map((line) => line.speaker))],
      part: dayPart(minute) ?? "afternoon",
    });
  }
  return { chats: { running, waits, last }, said, started };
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
