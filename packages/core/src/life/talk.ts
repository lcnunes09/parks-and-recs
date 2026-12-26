import { SPOTS, type SpotId } from "./spots.ts";
import type { World } from "./step.ts";

/**
 * Social chat: `talk(world, chats, seconds, random, canTalk)` returns the meetings `seconds` later and the lines
 * just said. The office holds no written lines (chat-without-scripts): a meeting starts with no lines, the page
 * asks the office for model-written ones paid from the speakers' fun wallets, and if none come the meeting ends
 * quietly. Like `step`, it is a pure reducer with an injected random source, so the same seed gives the same
 * meetings, and it never moves anyone.
 */

/** One line, always written by the model from the office's token budget. */
export interface Said {
  readonly speaker: string;
  readonly text: string;
  readonly fun?: true;
  /** Written by the model on this computer: free of charge, so the chat marks it "local" and never "fun tokens". */
  readonly source?: "local";
}

/** A meeting that just started: the page may ask the office for lines for it. */
export interface Started {
  readonly spot: SpotId;
  /** Who takes part, in speaking order. */
  readonly speakers: readonly string[];
}

/** A line just said at a spot, for the chat log. */
export interface SaidAt extends Said {
  readonly spot: SpotId;
  /** Which conversation the line belongs to ("cafe-3"), so the chat log can show its lines together. */
  readonly conversation: string;
}

export interface Conversation {
  readonly id: string;
  readonly speakers: readonly string[];
  /** Empty until the model's lines arrive. */
  readonly lines: readonly Said[];
  /** The line being said now (−1 before the first), and how many seconds it (or the wait for lines) has left. */
  readonly index: number;
  readonly left: number;
}

/** A single paid line shown over its speaker for a few seconds, such as an invite. */
interface Solo {
  readonly text: string;
  readonly left: number;
}

export interface Chats {
  /** At most one meeting per spot. */
  readonly running: ReadonlyMap<SpotId, Conversation>;
  /** Seconds before a new meeting may start at a spot that has company. */
  readonly waits: ReadonlyMap<SpotId, number>;
  /** Single lines (invites) showing over their speakers. */
  readonly solos: ReadonlyMap<string, Solo>;
  /** How many meetings have started, for each one's id. */
  readonly count: number;
}

export const NO_CHATS: Chats = { running: new Map(), waits: new Map(), solos: new Map(), count: 0 };

/** How long each line shows as a bubble. */
export const LINE_SECONDS = 4;
/** How long a meeting waits for the model's lines (the office gives the model 10 s) before ending quietly. */
export const LINES_WAIT_SECONDS = 12;
/** The pause between meetings at a spot. */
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

/** Two of the people sitting at a spot, chosen by the seeded random: the first speaks first. */
function pair(sitters: readonly string[], random: Random): string[] {
  const first = Math.floor(random() * sitters.length);
  return [sitters.at(first) ?? "", sitters.at((first + 1) % sitters.length) ?? ""];
}

/** Counts every invite bubble down, dropping the ones whose time is up. */
function tickSolos(solos: ReadonlyMap<string, Solo>, seconds: number): Map<string, Solo> {
  const next = new Map<string, Solo>();
  for (const [speaker, solo] of solos)
    if (solo.left - seconds > 0) next.set(speaker, { ...solo, left: solo.left - seconds });
  return next;
}

/**
 * Moves every spot's meeting on by `seconds`. `canTalk` is whether the page may ask for model lines at all (the
 * fun budget is on); without it nobody meets to talk, and the log shows only where everyone went.
 */
export function talk(
  world: World,
  chats: Chats,
  seconds: number,
  random: Random,
  canTalk: boolean,
): { readonly chats: Chats; readonly said: readonly SaidAt[]; readonly started: readonly Started[] } {
  const running = new Map(chats.running);
  const waits = new Map(chats.waits);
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
      // Work interrupts: the moment a speaker leaves the spot, the meeting stops.
      if (now.speakers.some((speaker) => !sitters.includes(speaker))) {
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
      // No lines came in time, or the last line is over.
      if (line === undefined) {
        end(spot);
        continue;
      }
      running.set(spot, { ...now, index, left: LINE_SECONDS });
      said.push({ ...line, spot, conversation: now.id });
      continue;
    }
    // Nobody to talk to, or nothing to talk with.
    if (sitters.length < 2 || !canTalk) {
      waits.delete(spot);
      continue;
    }
    const wait = (waits.get(spot) ?? pause(random)) - seconds;
    if (wait > 0) {
      waits.set(spot, wait);
      continue;
    }
    count += 1;
    const speakers = pair(sitters, random);
    waits.delete(spot);
    running.set(spot, {
      id: `${spot}-${String(count)}`,
      speakers,
      lines: [],
      index: -1,
      left: LINES_WAIT_SECONDS,
    });
    started.push({ spot, speakers });
  }
  return { chats: { running, waits, solos: tickSolos(chats.solos, seconds), count }, said, started };
}

/**
 * The model's lines for a meeting waiting for them: the speakers say them in turn from the next tick. Lines for
 * a spot with no meeting, for a meeting already talking, or from someone not in it are ignored.
 */
export function withLines(chats: Chats, spot: SpotId, lines: readonly Said[]): Chats {
  const now = chats.running.get(spot);
  if (now === undefined || now.lines.length > 0 || lines.length === 0) return chats;
  if (!lines.every((line) => now.speakers.includes(line.speaker))) return chats;
  const marked = lines.map(({ speaker, text, source }) =>
    source === "local" ? { speaker, text, source } : { speaker, text, fun: true as const },
  );
  const running = new Map(chats.running).set(spot, { ...now, lines: marked, index: -1, left: 0 });
  return { ...chats, running };
}

/** An invite the model wrote: it shows over the inviter for a few seconds. */
export function withInvite(chats: Chats, speaker: string, text: string): Chats {
  return { ...chats, solos: new Map(chats.solos).set(speaker, { text, left: LINE_SECONDS }) };
}

/** What each agent is saying right now, for the bubbles over their heads. */
export function speaking(chats: Chats): ReadonlyMap<string, string> {
  const now = new Map<string, string>();
  for (const [speaker, { text }] of chats.solos) now.set(speaker, text);
  for (const { lines, index } of chats.running.values()) {
    const line = lines.at(index);
    if (line && index >= 0) now.set(line.speaker, line.text);
  }
  return now;
}
