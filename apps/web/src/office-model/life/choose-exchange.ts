import type { DayPart, Exchange, When } from "./exchanges.ts";
import type { Mood } from "./mood.ts";
import type { SpotId } from "./spots.ts";

/**
 * Which exchange two free agents have next. Pure, with an injected random source, so a seed decides everything
 * and every rule is a short test:
 *
 * 1. Only exchanges whose every condition fits the speakers (spot, time of day, A's mood and job, a hand-off from
 *    A to B today, a busy or quiet day).
 * 2. Never one said anywhere in the office in the last hour. If nothing is left, the spot stays quiet: silence
 *    beats a repeat.
 * 3. Like a deck of cards: each fitting exchange once before any of them comes round again.
 * 4. The more an exchange is about these two (a hand-off, a job), the more likely it is, but never certain.
 */

/** What the office already shows about the people at a spot. Nothing about their work's content. */
export interface PairFacts {
  readonly spot: SpotId;
  readonly part: DayPart;
  readonly moods: ReadonlyMap<string, Mood>;
  /** Job titles as the Team list shows them ("Reviewer"). */
  readonly jobs: ReadonlyMap<string, string>;
  /** Hand-offs today, as "from>to" agent ids. */
  readonly handoffs: ReadonlySet<string>;
  readonly day?: "busy" | "quiet" | undefined;
}

/** What has been said: when each exchange was last used (minute of the day), and the current round's cards. */
export interface Memory {
  readonly used: ReadonlyMap<string, number>;
  readonly round: ReadonlySet<string>;
}

export const NO_MEMORY: Memory = { used: new Map(), round: new Set() };

export interface Chosen {
  readonly exchange: Exchange;
  /** Who says line 1 (and 3), and who answers (lines 2 and 4). */
  readonly a: string;
  readonly b: string;
  /** Every fitting card of the last round was dealt, so this one starts a new round. */
  readonly newRound: boolean;
}

const HOUR = 60;
const DAY = 24 * 60;

/** Minutes since `then`, round midnight too. */
const since = (then: number, now: number) => (now - then + DAY) % DAY;

function fits(when: When, a: string, b: string, facts: PairFacts): boolean {
  return (
    (when.spot === undefined || when.spot === facts.spot) &&
    (when.part === undefined || when.part === facts.part) &&
    (when.mood === undefined || when.mood === facts.moods.get(a)) &&
    (when.job === undefined || when.job === facts.jobs.get(a)) &&
    (when.handoff === undefined || facts.handoffs.has(`${a}>${b}`)) &&
    (when.day === undefined || when.day === facts.day)
  );
}

/** About these two in particular weighs more than about anyone at this spot. */
function weightOf(when: When): number {
  if (when.handoff === true || when.job !== undefined) return 3;
  if (when.mood !== undefined || when.day !== undefined) return 2;
  return 1;
}

/** Picks one item with a chance in proportion to its weight. */
function weighted<T>(items: readonly { readonly item: T; readonly weight: number }[], random: () => number) {
  const total = items.reduce((sum, { weight }) => sum + weight, 0);
  let left = random() * total;
  for (const { item, weight } of items) {
    left -= weight;
    if (left < 0) return item;
  }
  return items.at(-1)?.item;
}

/**
 * The next exchange for one of the `pairs` (each [A, B]; give both orders to let either open), or nothing when
 * every fitting exchange was said in the last hour.
 */
export function chooseExchange(
  exchanges: readonly Exchange[],
  pairs: readonly (readonly [string, string])[],
  facts: PairFacts,
  memory: Memory,
  minute: number,
  random: () => number,
): Chosen | undefined {
  const fresh = pairs.flatMap(([a, b]) =>
    exchanges
      .filter((exchange) => fits(exchange.when, a, b, facts))
      .filter((exchange) => {
        const used = memory.used.get(exchange.id);
        return used === undefined || since(used, minute) >= HOUR;
      })
      .map((exchange) => ({ item: { exchange, a, b }, weight: weightOf(exchange.when) })),
  );
  const thisRound = fresh.filter(({ item }) => !memory.round.has(item.exchange.id));
  // A used-up round starts again (still skipping the last hour).
  const newRound = thisRound.length === 0;
  const chosen = weighted(newRound ? fresh : thisRound, random);
  return chosen === undefined ? undefined : { ...chosen, newRound };
}

/** Memory after an exchange is used at `minute`; a new round forgets the old round's cards. */
export function remember(memory: Memory, id: string, minute: number, newRound = false): Memory {
  return {
    used: new Map(memory.used).set(id, minute),
    round: new Set(newRound ? [] : memory.round).add(id),
  };
}

/** A line with the two speakers' names in place of `{a}` and `{b}`. */
export function fill(line: string, a: string, b: string, names: ReadonlyMap<string, string>): string {
  return line.replaceAll("{a}", names.get(a) ?? a).replaceAll("{b}", names.get(b) ?? b);
}
