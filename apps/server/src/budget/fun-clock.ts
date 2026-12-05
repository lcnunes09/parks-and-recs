import {
  dayCounts,
  finishedTurns,
  lastWeek,
  localDay,
  starOfWeek,
  type AgentEvent,
  type DayCount,
} from "@parks-and-recs/core";
import type { SpendLedger } from "./spend-ledger.ts";

/** A line the office says by itself: an evening thought (growth) or the star's thank-you. */
export interface SaidByOffice {
  readonly from: string;
  readonly text: string;
  readonly kind: "growth" | "star";
}

export interface FunClockDeps {
  readonly desk: {
    reflection(agentId: string, day: DayCount): Promise<string | undefined>;
    speech(agentId: string, turns: number): Promise<string | undefined>;
  };
  readonly ledger: SpendLedger;
  /** The office's history, read when a thought or the star is due. */
  readonly events: () => Iterable<AgentEvent>;
  /** Roster ids: only they can reflect or be the star. */
  readonly roster: readonly string[];
  readonly now: () => number;
  readonly say: (line: SaidByOffice) => void;
}

/** This week's star from the ledger, and the Monday its bonus started; undefined until picked or for nobody. */
export function currentStar(
  ledger: Pick<SpendLedger, "starOf">,
  now: number,
): { readonly agent: string; readonly since: string } | undefined {
  const monday = localDay(new Date(lastWeek(new Date(now)).end));
  const agent = ledger.starOf(monday);
  return typeof agent === "string" ? { agent, since: monday } : undefined;
}

/** Evening thoughts start at this local hour. */
const EVENING_HOUR = 18;

/**
 * The office's own timed moments, run from the ticker: each Monday it picks the Agent of the Week (once, kept in
 * the ledger so a restart does not pick again), and from 18:00 each agent that finished a turn today writes one
 * thought. Each pass runs once a day at most, so a failing model is not asked every tick.
 */
export class FunClock {
  readonly #deps: FunClockDeps;
  #busy = false;
  #eveningDone: string | undefined;

  constructor(deps: FunClockDeps) {
    this.#deps = deps;
  }

  /** This week's star and the Monday its bonus started, once picked. */
  star(): { readonly agent: string; readonly since: string } | undefined {
    return currentStar(this.#deps.ledger, this.#deps.now());
  }

  async tick(): Promise<void> {
    if (this.#busy) return;
    this.#busy = true;
    try {
      await this.#pickStar();
      await this.#evening();
    } finally {
      this.#busy = false;
    }
  }

  #monday(): string {
    return localDay(new Date(lastWeek(new Date(this.#deps.now())).end));
  }

  async #pickStar(): Promise<void> {
    const monday = this.#monday();
    if (this.#deps.ledger.starOf(monday) !== undefined) return;
    const week = lastWeek(new Date(this.#deps.now()));
    const turns = finishedTurns(this.#deps.events());
    const star = starOfWeek(turns, week, this.#deps.roster) ?? null;
    this.#deps.ledger.setStar(monday, star);
    if (star === null) return;
    const count = turns.filter((t) => t.agentId === star && t.at >= week.start && t.at < week.end).length;
    const text = await this.#deps.desk.speech(star, count);
    if (text !== undefined) this.#deps.say({ from: star, text, kind: "star" });
  }

  async #evening(): Promise<void> {
    const now = new Date(this.#deps.now());
    const today = localDay(now);
    if (now.getHours() < EVENING_HOUR || this.#eveningDone === today) return;
    this.#eveningDone = today;
    const counts = dayCounts(this.#deps.events(), today);
    const thoughts = this.#deps.ledger.thoughts();
    for (const agentId of this.#deps.roster) {
      const count = counts.get(agentId);
      if (count === undefined || thoughts.get(agentId)?.day === today) continue;
      const text = await this.#deps.desk.reflection(agentId, count);
      // No room left in the growth pool: the remaining agents skip today.
      if (text === undefined) return;
      this.#deps.ledger.saveThought(agentId, today, text);
      this.#deps.say({ from: agentId, text, kind: "growth" });
    }
  }
}
