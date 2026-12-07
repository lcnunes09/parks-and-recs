import {
  dayCounts,
  lastWeek,
  localDay,
  weekContest,
  type AgentEvent,
  type Contest,
  type StarFacts,
  type DayCount,
} from "@parks-and-recs/core";
import type { SpendLedger } from "./spend-ledger.ts";

/** A line the office says by itself: an evening thought (growth), the star's thank-you, or a calm notice. */
export interface SaidByOffice {
  readonly from: string;
  readonly text: string;
  readonly kind: "growth" | "star" | "notice";
}

export interface FunClockDeps {
  readonly desk: {
    reflection(agentId: string, day: DayCount): Promise<string | undefined>;
    speech(agentId: string, facts: StarFacts): Promise<string | undefined>;
  };
  readonly ledger: SpendLedger;
  /** The office's history, read when a thought or the star is due. */
  readonly events: () => Iterable<AgentEvent>;
  /** Roster ids: only they can reflect or be the star. */
  readonly roster: readonly string[];
  readonly now: () => number;
  readonly say: (line: SaidByOffice) => void;
  /** Each agent's work tokens for the week that starts on this Monday, when known (show-work-tokens). */
  readonly weekTokens?: (monday: string) => ReadonlyMap<string, number>;
}

const noStar = (reason: NonNullable<Contest["reason"]>) =>
  reason === "one-sided"
    ? "No Agent of the Week: one teammate did nearly all the work."
    : "No Agent of the Week: fewer than two teammates had a full week of work.";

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
  #contest: { readonly monday: string; readonly contest: Contest } | undefined;

  constructor(deps: FunClockDeps) {
    this.#deps = deps;
  }

  /** This week's star and the Monday its bonus started, once picked. */
  star(): { readonly agent: string; readonly since: string } | undefined {
    return currentStar(this.#deps.ledger, this.#deps.now());
  }

  /**
   * Last week's contest from the notes: the facts behind this week's star (or why nobody has one). Last week
   * never changes once it is over, so it is worked out once per Monday.
   */
  contest(): Contest {
    const monday = this.#monday();
    if (this.#contest?.monday === monday) return this.#contest.contest;
    const week = lastWeek(new Date(this.#deps.now()));
    const tokens = this.#deps.weekTokens?.(localDay(new Date(week.start)));
    const contest = weekContest([...this.#deps.events()], week, this.#deps.roster, tokens);
    this.#contest = { monday, contest };
    return contest;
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
    const { winner, reason, rows } = this.contest();
    this.#deps.ledger.setStar(monday, winner ?? null);
    if (winner === undefined) {
      if (reason !== undefined && rows.length > 0)
        this.#deps.say({ from: "Office", text: noStar(reason), kind: "notice" });
      return;
    }
    const row = rows.find((r) => r.agentId === winner);
    if (row === undefined) return;
    const text = await this.#deps.desk.speech(winner, {
      workingTurns: row.workingTurns,
      days: row.daysWorked,
      minutesWorked: Math.round(row.workMs / 60_000),
    });
    if (text !== undefined) this.#deps.say({ from: winner, text, kind: "star" });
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
